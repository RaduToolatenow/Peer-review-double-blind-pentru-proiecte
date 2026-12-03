import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { lock } from '../allocation/allocation.service';
import { DisputeStatus, ReviewStatus } from '../generated/prisma/enums';
import { msg } from '../i18n/messages';
import { isInvalidReview, isSentReview } from '../prisma/db-errors';
import { PrismaService } from '../prisma/prisma.service';
import { checkScores, INVALID_REVIEW, ReviewDto } from '../reviews/review.dto';
import { submissionView } from '../submissions/submissions.service';
import { csvDecimal, toCsv } from './csv';
import { aggregate, disagreement, effectiveGrade } from './grade';
import { loadGrading, loadReviewerGrades, overridesOf, round2 } from './grading';

const NOT_FOUND = msg('grades.submissionNotFound');
const ALREADY_SENT = msg('reviews.alreadySent');

const CRITERIA = {
  orderBy: { position: 'asc' },
  select: {
    id: true,
    position: true,
    title: true,
    weight: true,
    levels: { orderBy: { score: 'asc' }, select: { id: true, score: true, descriptor: true } },
  },
} as const;

/**
 * D-025: the professor's calibration reviews and the grades of an assignment. Reviewers leave
 * this service only as numbers, never as ids or emails (D-014).
 */
@Injectable()
export class GradesService {
  constructor(private readonly prisma: PrismaService) {}

  async calibration(userId: string, assignmentId: string, submissionId: string) {
    const submission = await this.prisma.submission.findFirst({
      where: { id: submissionId, assignmentId, assignment: { createdById: userId } },
      include: {
        team: { select: { name: true } },
        assignment: {
          select: { title: true, reviewDeadline: true, allocatedAt: true, rubric: { select: { criteria: CRITERIA } } },
        },
        reviews: {
          where: { reviewerId: userId },
          select: { status: true, submittedAt: true, scores: { select: { criterionId: true, levelId: true, feedback: true } } },
        },
      },
    });
    if (!submission) {
      throw new NotFoundException(NOT_FOUND);
    }
    const { assignment } = submission;
    const review = submission.reviews[0];
    const sent = review?.status === ReviewStatus.SUBMITTED;
    return {
      assignmentId,
      assignmentTitle: assignment.title,
      teamName: submission.team.name,
      reviewDeadline: assignment.reviewDeadline,
      status: review?.status ?? ReviewStatus.ALLOCATED,
      submittedAt: review?.submittedAt ?? null,
      canSend: !sent && assignment.allocatedAt !== null && new Date() < assignment.reviewDeadline,
      submission: submissionView(submission),
      criteria: assignment.rubric.criteria,
      scores: review?.scores ?? [],
    };
  }

  /** Sends the professor's calibration review at once; afterwards it never changes (D-023, D-025). */
  async calibrate(userId: string, assignmentId: string, submissionId: string, dto: ReviewDto) {
    const scores = checkScores(dto.scores);
    const found = await this.prisma.submission.findFirst({
      where: { id: submissionId, assignmentId, assignment: { createdById: userId } },
      select: { id: true },
    });
    if (!found) {
      throw new NotFoundException(NOT_FOUND);
    }
    try {
      await this.prisma.$transaction(async (tx) => {
        // PATTERN-004: one review per submission and reviewer, checked under the assignment's lock.
        const assignment = await lock(tx, assignmentId);
        if (assignment.allocatedAt === null) {
          throw new ConflictException(msg('grades.calibrationAfterAllocation'));
        }
        if (new Date() >= assignment.reviewDeadline) {
          throw new ConflictException(msg('reviews.deadlinePassed'));
        }
        if (await tx.review.findUnique({ where: { submissionId_reviewerId: { submissionId, reviewerId: userId } } })) {
          throw new ConflictException(ALREADY_SENT);
        }
        const review = await tx.review.create({ data: { submissionId, reviewerId: userId, isCalibration: true } });
        await tx.reviewScore.createMany({ data: scores.map((s) => ({ reviewId: review.id, ...s })) });
        await tx.review.update({
          where: { id: review.id },
          data: { status: ReviewStatus.SUBMITTED, submittedAt: new Date() },
        });
      });
    } catch (error) {
      if (isInvalidReview(error)) {
        throw new BadRequestException(INVALID_REVIEW);
      }
      if (isSentReview(error)) {
        throw new ConflictException(ALREADY_SENT);
      }
      throw error;
    }
    return this.calibration(userId, assignmentId, submissionId);
  }

  /** The grade of every evaluated team's submission and each reviewer's reliability, by number. */
  async grades(userId: string, assignmentId: string) {
    return (await this.gradesAndComputed(userId, assignmentId)).body;
  }

  /** The grades, and each team's computed grade before the professor's override (D-042). */
  private async gradesAndComputed(userId: string, assignmentId: string) {
    const grading = await loadGrading(this.prisma, { id: assignmentId, createdById: userId });
    if (!grading) {
      throw new NotFoundException(msg('rubrics.activeNotFound'));
    }
    const { assignment, criteria, submissions, reviews, reliability } = grading;
    const provisional = new Date() < assignment.reviewDeadline;
    if (assignment.allocatedAt === null) {
      return { body: { allocated: false, provisional, submissions: [], reviewers: [] }, computed: new Map<string, number | null>() };
    }
    const grades = aggregate(criteria, reviews, reliability, submissions.map((s) => s.id));
    // D-028: every reviewer allocated a peer review, including one who has sent nothing yet.
    const reviewerGrades = await loadReviewerGrades(this.prisma, grading);

    const body = {
      allocated: true,
      provisional,
      // D-042: the grade that counts, the professor's override when active.
      submissions: submissions.map((s) => ({
        teamId: s.teamId,
        teamName: s.team.name,
        grade: effectiveGrade(grades.get(s.id) ?? null, overridesOf(s).latest),
        reviewsCounted: s.reviews.filter((r) => !r.isCalibration).length,
        calibrated: s.reviews.some((r) => r.isCalibration),
        disputes: disputeCounts(s.reviews.flatMap((r) => r.disputes)),
      })),
      // D-039: the teams whose reviewers disagree, so the page lists them first, marked.
      disagreements: submissions
        .filter((s) => disagreement(criteria, reviews.filter((r) => r.submissionId === s.id)))
        .map((s) => s.teamId),
      // D-042: the teams whose grade the professor overrode, with the computed grade the page shows under it.
      overridden: submissions
        .filter((s) => overridesOf(s).active !== null)
        .map((s) => ({ teamId: s.teamId, computedGrade: grades.get(s.id) ?? null })),
      // D-014: numbered in the order of their random ids, which says nothing about who they are.
      reviewers: [...reviewerGrades.keys()]
        .sort()
        .map((reviewerId, index) => {
          const r = reliability.get(reviewerId) ?? { reliability: 1, flagged: false, measured: false };
          return {
            number: index + 1,
            reliability: round2(r.reliability),
            flagged: r.flagged,
            measured: r.measured,
            reviewsSent: reviews.filter((review) => !review.calibration && review.reviewerId === reviewerId).length,
            reviewerGrade: reviewerGrades.get(reviewerId)!.grade,
          };
        }),
    };
    return { body, computed: new Map(submissions.map((s) => [s.teamId, grades.get(s.id) ?? null])) };
  }

  /** D-029: note.csv, one row per evaluated team with a submission, as the grades show them. */
  async exportTeams(userId: string, assignmentId: string) {
    const { body: grades, computed } = await this.gradesAndComputed(userId, assignmentId);
    if (!grades.allocated) {
      throw new ConflictException(msg('grades.exportAfterAllocation'));
    }
    const status = grades.provisional ? 'provizorie' : 'finală';
    // D-039: the excluded reviews, per team.
    const excluded = await this.prisma.review.findMany({
      where: { excludedAt: { not: null }, submission: { assignmentId } },
      select: { submission: { select: { teamId: true } } },
    });
    const excludedOf = (teamId: string) => excluded.filter((r) => r.submission.teamId === teamId).length;
    return toCsv(
      ['Echipa', 'Evaluări primite', 'Excluse', 'Calibrată', 'Nota (1–10)', 'Nota calculată (1–10)', 'Contestații deschise', 'Contestații admise', 'Contestații respinse', 'Stare'],
      grades.submissions.map((s) => [
        s.teamName,
        s.reviewsCounted,
        excludedOf(s.teamId),
        s.calibrated,
        csvDecimal(s.grade),
        csvDecimal(computed.get(s.teamId) ?? null),
        s.disputes.open,
        s.disputes.upheld,
        s.disputes.rejected,
        status,
      ]),
    );
  }

  /** D-029: evaluatori.csv, one row per reviewer number (D-014), as the grades show them. */
  async exportReviewers(userId: string, assignmentId: string) {
    const grades = await this.allocatedGrades(userId, assignmentId);
    const status = grades.provisional ? 'provizorie' : 'finală';
    return toCsv(
      ['Evaluator (nr.)', 'Fiabilitate', 'Semnalat', 'Măsurată', 'Evaluări trimise', 'Nota de evaluator (1–10)', 'Stare'],
      grades.reviewers.map((r) => [
        r.number,
        csvDecimal(r.reliability),
        r.flagged,
        r.measured,
        r.reviewsSent,
        csvDecimal(r.reviewerGrade),
        status,
      ]),
    );
  }

  private async allocatedGrades(userId: string, assignmentId: string) {
    const grades = await this.grades(userId, assignmentId);
    if (!grades.allocated) {
      throw new ConflictException(msg('grades.exportAfterAllocation'));
    }
    return grades;
  }
}

function disputeCounts(disputes: { status: DisputeStatus }[]) {
  const count = (status: DisputeStatus) => disputes.filter((d) => d.status === status).length;
  return { open: count(DisputeStatus.OPEN), upheld: count(DisputeStatus.UPHELD), rejected: count(DisputeStatus.REJECTED) };
}
