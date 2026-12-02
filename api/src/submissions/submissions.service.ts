import { randomUUID } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { lock } from '../allocation/allocation.service';
import { teamIsEvaluated } from '../assignments/assignment-scope';
import { phaseAt } from '../assignments/assignments.service';
import { Prisma } from '../generated/prisma/client';
import { DisputeStatus } from '../generated/prisma/enums';
import { loadGrading, loadReviewerGrades } from '../grades/grading';
import { msg } from '../i18n/messages';
import { isMissingLinkAndFile } from '../prisma/db-errors';
import { PrismaService } from '../prisma/prisma.service';
import { cleanOffice } from './clean-office';
import { cleanOpenDocument } from './clean-opendocument';
import { cleanPdf } from './clean-pdf';
import { cleanZip, ZipTooLargeError } from './clean-zip';
import { findNamesInFile, NameMatch, surnamesOf } from './find-names';
import { FILE_STORE, FileStore } from './file-store';
import { CONTENT_TYPES, detectFileType, FileType, MAX_BYTES } from './file-type';
import { SubmissionDto, UploadedFileData } from './submission.dto';

const NOT_FOUND = msg('assignments.notFound');

interface StoredSubmission {
  id: string;
  link: string | null;
  description: string | null;
  fileType: string | null;
  submittedAt: Date;
  updatedAt: Date;
}

/** What may leave the server about a submission: never who submitted it (D-014). */
export function submissionView(submission: StoredSubmission) {
  return {
    id: submission.id,
    link: submission.link,
    description: submission.description,
    fileType: submission.fileType,
    // D-032: null when only a link was submitted.
    fileUrl: submission.fileType ? `/api/submissions/${submission.id}/file` : null,
    submittedAt: submission.submittedAt,
    updatedAt: submission.updatedAt,
  };
}

/** Students hand in a link and a cleaned file for their team (D-016). */
@Injectable()
export class SubmissionsService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(FILE_STORE) private readonly files: FileStore,
  ) {}

  /**
   * The assignments a student reviews in (D-022): those of their classes, and those they joined
   * through the link. `teamName` is null where the student's team is not evaluated or they joined
   * through the link: there they only review (Q-011).
   */
  private async studentAssignments(userId: string) {
    const [memberships, linked] = await Promise.all([
      this.prisma.teamMember.findMany({
        where: { userId },
        select: { classId: true, teamId: true, team: { select: { name: true } } },
      }),
      this.prisma.assignmentReviewer.findMany({ where: { userId }, select: { assignmentId: true } }),
    ]);
    const teamByClass = new Map(memberships.map((m) => [m.classId, m]));
    const assignments = await this.prisma.assignment.findMany({
      where: { OR: [{ classId: { in: [...teamByClass.keys()] } }, { id: { in: linked.map((l) => l.assignmentId) } }] },
      include: {
        class: { select: { name: true } },
        chosenTeams: { select: { teamId: true } },
        submissions: { where: { teamId: { in: memberships.map((m) => m.teamId) } } },
      },
      orderBy: { submissionDeadline: 'asc' },
    });
    return assignments.map((a) => {
      const membership = teamByClass.get(a.classId);
      const evaluated =
        membership !== undefined &&
        teamIsEvaluated({ rubricAppliesTo: a.rubricAppliesTo, chosenTeamIds: a.chosenTeams.map((t) => t.teamId) }, membership.teamId);
      return { ...a, teamName: evaluated ? membership.team.name : null };
    });
  }

  /** D-023: the student's reviews, numbered per assignment in a stable order that says nothing about the team. */
  private myReviewRows(userId: string) {
    return this.prisma.review.findMany({
      where: { reviewerId: userId },
      orderBy: { id: 'asc' },
      select: { id: true, status: true, submission: { select: { assignmentId: true } } },
    });
  }

  /**
   * "Temele mele" (D-040): only the assignments where the student's team is evaluated, with the
   * team's submission and its name warning (D-038), which only the team sees.
   */
  async myAssignments(userId: string) {
    const [assignments, reviews] = await Promise.all([this.studentAssignments(userId), this.myReviewRows(userId)]);
    const now = new Date();
    return assignments
      .filter((a) => a.teamName !== null)
      .map((a) => ({
        id: a.id,
        title: a.title,
        description: a.description,
        className: a.class.name,
        teamName: a.teamName,
        submissionDeadline: a.submissionDeadline,
        reviewDeadline: a.reviewDeadline,
        disputeDeadline: a.disputeDeadline,
        phase: phaseAt(a, now),
        submission: a.submissions[0] ? { ...submissionView(a.submissions[0]), nameWarning: a.submissions[0].nameWarning } : null,
        hasReviews: reviews.some((r) => r.submission.assignmentId === a.id),
      }));
  }

  /**
   * "De evaluat" (D-040): every assignment the student reviews in, newest first, with their reviews
   * by number, the withdrawal (D-022) and the reviewer grade (D-028); reviewer-only ones too (Q-011).
   */
  async myReviews(userId: string) {
    const [assignments, reviews, withdrawals] = await Promise.all([
      this.studentAssignments(userId),
      this.myReviewRows(userId),
      this.prisma.assignmentWithdrawal.findMany({ where: { userId }, select: { assignmentId: true } }),
    ]);
    const withdrawnIds = new Set(withdrawals.map((w) => w.assignmentId));
    const now = new Date();
    const reviewerGrades = new Map(
      await Promise.all(
        assignments
          .filter((a) => now >= a.disputeDeadline && reviews.some((r) => r.submission.assignmentId === a.id))
          .map(async (a) => [a.id, await this.reviewerGrade(userId, a.id)] as const),
      ),
    );
    return assignments.reverse().map((a) => {
      const withdrawn = withdrawnIds.has(a.id);
      return {
        id: a.id,
        title: a.title,
        className: a.class.name,
        teamName: a.teamName,
        submissionDeadline: a.submissionDeadline,
        reviewDeadline: a.reviewDeadline,
        disputeDeadline: a.disputeDeadline,
        phase: phaseAt(a, now),
        withdrawn,
        canWithdraw: !withdrawn && now < a.reviewDeadline,
        reviews: reviews
          .filter((r) => r.submission.assignmentId === a.id)
          .map((r, index) => ({ id: r.id, number: index + 1, status: r.status })),
        reviewerGrade: reviewerGrades.get(a.id) ?? null,
      };
    });
  }

  /**
   * D-028: the student's own reviewer grade, after the dispute deadline, each review under the
   * number it has in their list; provisional while a dispute of the assignment is open.
   */
  private async reviewerGrade(userId: string, assignmentId: string) {
    const grading = await loadGrading(this.prisma, { id: assignmentId });
    const mine = grading ? (await loadReviewerGrades(this.prisma, grading)).get(userId) : undefined;
    if (!grading || !mine) {
      return null;
    }
    const numbers = await this.prisma.review.findMany({
      where: { reviewerId: userId, submission: { assignmentId } },
      orderBy: { id: 'asc' },
      select: { id: true },
    });
    const open = await this.prisma.dispute.count({ where: { status: DisputeStatus.OPEN, review: { submission: { assignmentId } } } });
    return {
      grade: mine.grade,
      provisional: open > 0,
      reviews: mine.reviews
        .map(({ id, ...review }) => ({ number: numbers.findIndex((n) => n.id === id) + 1, ...review }))
        .sort((x, y) => x.number - y.number),
    };
  }

  async submit(userId: string, assignmentId: string, dto: SubmissionDto, file: UploadedFileData | undefined) {
    const assignment = await this.prisma.assignment.findUnique({
      where: { id: assignmentId },
      include: { chosenTeams: { select: { teamId: true } } },
    });
    const membership = assignment
      ? await this.prisma.teamMember.findUnique({ where: { classId_userId: { classId: assignment.classId, userId } } })
      : null;
    if (!assignment || !membership) {
      throw new NotFoundException(NOT_FOUND);
    }
    const scope = { rubricAppliesTo: assignment.rubricAppliesTo, chosenTeamIds: assignment.chosenTeams.map((t) => t.teamId) };
    if (!teamIsEvaluated(scope, membership.teamId)) {
      throw new ForbiddenException(msg('submissions.teamNotEvaluated'));
    }
    // The submission deadline is enforced here, on the server.
    if (new Date() >= assignment.submissionDeadline) {
      throw new ConflictException(msg('submissions.deadlinePassed'));
    }
    // D-032: the file is optional; without a new one, a replacement keeps the file already stored.
    // D-038: a new file also replaces the name warning; without one, the warning stays with the kept file.
    const stored = file && file.size > 0 ? await this.store(file, await this.teamSurnames(membership.teamId)) : null;

    const where = { assignmentId_teamId: { assignmentId, teamId: membership.teamId } };
    const data = { link: dto.link ?? null, description: dto.description || null, ...stored };
    let previous: { fileKey: string | null } | null;
    try {
      // PATTERN-004: two members replacing at once take turns, so each deletes the file it replaced.
      previous = await this.prisma.$transaction(async (tx) => {
        await lock(tx, assignmentId);
        const replaced = await tx.submission.findUnique({ where, select: { fileKey: true } });
        // Not an upsert: its INSERT would be checked against submissions_link_or_file without the stored file.
        if (replaced) {
          await tx.submission.update({ where, data });
        } else {
          await tx.submission.create({ data: { assignmentId, teamId: membership.teamId, ...data } });
        }
        return replaced;
      });
    } catch (error) {
      if (stored) {
        await this.files.delete(stored.fileKey);
      }
      if (isMissingLinkAndFile(error)) {
        throw new ConflictException(msg('submissions.linkOrFile'));
      }
      throw error;
    }
    if (stored && previous?.fileKey) {
      await this.files.delete(previous.fileKey);
    }
    return (await this.myAssignments(userId)).find((a) => a.id === assignmentId)!;
  }

  /** The cleaned file, for the assignment's professor, a member of the team or one of its reviewers (D-023); 404 for anyone else. */
  async download(userId: string, submissionId: string) {
    const submission = await this.prisma.submission.findUnique({
      where: { id: submissionId },
      include: {
        assignment: { select: { createdById: true } },
        team: { select: { members: { where: { userId } } } },
        reviews: { where: { reviewerId: userId }, select: { id: true } },
      },
    });
    const allowed =
      submission &&
      (submission.assignment.createdById === userId || submission.team.members.length > 0 || submission.reviews.length > 0);
    // D-032: a submission with only a link has no file.
    const data = allowed && submission.fileKey ? await this.files.get(submission.fileKey) : null;
    if (!submission || !data) {
      throw new NotFoundException(msg('submissions.fileNotFound'));
    }
    const fileType = submission.fileType as FileType;
    return {
      data,
      contentType: CONTENT_TYPES[fileType],
      fileName: `predare-${submission.id.slice(0, 8)}.${fileType}`,
    };
  }

  /** D-038: the surnames of a team's members, from their emails. */
  private async teamSurnames(teamId: string): Promise<string[]> {
    const members = await this.prisma.teamMember.findMany({ where: { teamId }, select: { user: { select: { email: true } } } });
    return surnamesOf(members.map((m) => m.user.email));
  }

  /**
   * Checks, cleans and stores an uploaded file (D-032); returns its key, its type and the team's
   * surnames found in its text (D-038), or the database's NULL when none is.
   */
  private async store(
    file: UploadedFileData,
    surnames: string[],
  ): Promise<{ fileKey: string; fileType: FileType; nameWarning: NameMatch[] | typeof Prisma.DbNull }> {
    const fileType = detectFileType(file.buffer);
    // D-032: up to 20 MB arrives (the ZIP limit); anything else stops at 10 MB.
    if (fileType !== 'zip' && file.size > MAX_BYTES) {
      throw new HttpException({ statusCode: 413, message: msg('submissions.fileTooLarge'), error: 'Payload Too Large' }, 413);
    }
    if (!fileType) {
      throw new BadRequestException(msg('submissions.fileType'));
    }
    const cleaned = await this.clean(fileType, file.buffer);
    const names = await findNamesInFile(cleaned, surnames);
    const fileKey = `${randomUUID()}.${fileType}`;
    await this.files.put(fileKey, cleaned, CONTENT_TYPES[fileType]);
    return { fileKey, fileType, nameWarning: names.length > 0 ? names : Prisma.DbNull };
  }

  private async clean(fileType: FileType, file: Buffer): Promise<Buffer> {
    try {
      switch (fileType) {
        case 'pdf':
          return await cleanPdf(file);
        case 'docx':
        case 'pptx':
          return cleanOffice(file);
        case 'odt':
        case 'odp':
          return cleanOpenDocument(file);
        case 'zip':
          return await cleanZip(file);
      }
    } catch (error) {
      if (error instanceof ZipTooLargeError) {
        throw new BadRequestException(error.message);
      }
      throw new BadRequestException(msg('submissions.unreadable'));
    }
  }
}
