import request from 'supertest';
import { AllocationService } from '../src/allocation/allocation.service';
import { ReviewStatus, Role } from '../src/generated/prisma/enums';
import { loadGrading, loadReviewerGrades } from '../src/grades/grading';
import { FILE_STORE, FileStore } from '../src/submissions/file-store';
import { clearDatabase, createAssignment, createClass, createRubric, createTestApp, DAY_MS, signedIn } from './helpers';

type Agent = ReturnType<typeof request.agent>;

const GOOD = 'Structura e clară, dar lipsesc testele pentru formular.';
const REASON = 'Nivelurile nu se potrivesc cu feedback-ul scris.';

describe('excluded reviews and disagreement (D-039)', () => {
  let ctx: Awaited<ReturnType<typeof createTestApp>>;
  let allocation: AllocationService;
  let files: FileStore;

  beforeAll(async () => {
    ctx = await createTestApp();
    allocation = ctx.app.get(AllocationService);
    files = ctx.app.get(FILE_STORE);
  });

  beforeEach(async () => {
    await clearDatabase(ctx.prisma);
  });

  afterAll(async () => {
    await ctx.close();
  });

  /**
   * Three solo teams, a rubric with two criteria of levels 1 and 2, an assignment (k = 2), so each
   * student reviews the two other submissions. The professor calibrates team 0 at the highest
   * level; student 0 answers the lowest level, the others the highest. Teams 1 and 2 each get
   * student 0's lowest and another student's highest level: reviewers disagree there.
   */
  async function setup() {
    const { agent: professor, user: prof } = await signedIn(ctx, 'prof@test.example', Role.PROFESSOR);
    const rubric = await createRubric(ctx.prisma, prof.id);
    const second = await ctx.prisma.rubricCriterion.create({
      data: {
        rubricId: rubric.id,
        title: 'Documentația',
        weight: 1,
        position: 2,
        levels: { create: [{ score: 1, descriptor: 'Lipsește' }, { score: 2, descriptor: 'README complet' }] },
      },
      include: { levels: true },
    });
    const criteria = [rubric.criteria[0], second].map((c) => ({ ...c, levels: [...c.levels].sort((a, b) => a.score - b.score) }));
    const klass = await createClass(ctx.prisma, prof.id, 3);
    const assignment = await createAssignment(ctx.prisma, prof.id, rubric.id, klass.id, new Date(Date.now() + 3 * DAY_MS));
    const students: { agent: Agent; id: string; email: string }[] = [];
    const submissions: { id: string; teamId: string }[] = [];
    for (let t = 0; t < 3; t += 1) {
      const team = klass.teams[t];
      const email = `s${t}@test.example`;
      const { agent, user } = await signedIn(ctx, email, Role.STUDENT);
      await ctx.prisma.teamMember.create({ data: { teamId: team.id, classId: klass.id, userId: user.id } });
      const fileKey = `f${t}.pdf`;
      await files.put(fileKey, Buffer.from('%PDF-1.4 test'), 'application/pdf');
      submissions.push(
        await ctx.prisma.submission.create({
          data: { assignmentId: assignment.id, teamId: team.id, link: `https://p${t}.example`, fileKey, fileType: 'pdf' },
        }),
      );
      students.push({ agent, id: user.id, email });
    }
    await allocation.allocateDue(new Date(Date.now() + 5 * DAY_MS));
    const answer = (level: 0 | 1) => ({
      scores: criteria.map((c) => ({ criterionId: c.id, levelId: c.levels[level].id, feedback: GOOD })),
    });
    await professor
      .post(`/api/assignments/${assignment.id}/submissions/${submissions[0].id}/calibration`)
      .send(answer(1))
      .expect(200);
    for (const [index, student] of students.entries()) {
      const reviews = await ctx.prisma.review.findMany({ where: { reviewerId: student.id } });
      for (const r of reviews) {
        await student.agent.post(`/api/my/reviews/${r.id}`).send(answer(index === 0 ? 0 : 1)).expect(200);
      }
    }
    return { professor, prof, klass, assignment, students, submissions };
  }

  type Setup = Awaited<ReturnType<typeof setup>>;

  /** The number, on the team's results page, of the given reviewer's review (PATTERN-005). */
  async function numberOf(s: Setup, team: number, reviewerId: string) {
    const reviews = await ctx.prisma.review.findMany({
      where: { submissionId: s.submissions[team].id, status: ReviewStatus.SUBMITTED },
      orderBy: { id: 'asc' },
    });
    return reviews.findIndex((r) => r.reviewerId === reviewerId) + 1;
  }

  function exclusionUrl(s: Setup, team: number, number: number) {
    return `/api/assignments/${s.assignment.id}/teams/${s.klass.teams[team].id}/reviews/${number}/exclusion`;
  }

  async function closeReviews(s: Setup) {
    await ctx.prisma.assignment.update({ where: { id: s.assignment.id }, data: { reviewDeadline: new Date(Date.now() - 1000) } });
  }

  it("lets only the assignment's professor exclude a sent peer review, once, with a reason", async () => {
    const s = await setup();
    const number = await numberOf(s, 0, s.students[1].id);
    const calibration = await numberOf(s, 0, s.prof.id);
    const { agent: other } = await signedIn(ctx, 'other@test.example', Role.PROFESSOR);

    await s.students[0].agent.post(exclusionUrl(s, 0, number)).send({ reason: REASON }).expect(403);
    await other.post(exclusionUrl(s, 0, number)).send({ reason: REASON }).expect(404);
    await s.professor.post(exclusionUrl(s, 0, 9)).send({ reason: REASON }).expect(404);

    const short = await s.professor.post(exclusionUrl(s, 0, number)).send({ reason: `  ${'x'.repeat(19)}  ` }).expect(400);
    expect(short.body.message).toBe('Scrie un motiv de cel puțin 20 de caractere.');
    await s.professor.post(exclusionUrl(s, 0, number)).send({}).expect(400);
    const english = await s.professor
      .post(exclusionUrl(s, 0, number))
      .set('Accept-Language', 'en')
      .send({ reason: 'too short' })
      .expect(400);
    expect(english.body.message).toBe('Write a reason of at least 20 characters.');

    const calibrated = await s.professor.post(exclusionUrl(s, 0, calibration)).send({ reason: REASON }).expect(409);
    expect(calibrated.body.message).toBe('Doar o evaluare trimisă de un student se poate exclude, nu calibrarea ta.');

    const res = await s.professor.post(exclusionUrl(s, 0, number)).send({ reason: `  ${REASON}  ` }).expect(200);
    expect(res.body.reviewers[number - 1].excluded).toEqual({ reason: REASON, at: expect.any(String) });

    const again = await s.professor.post(exclusionUrl(s, 0, number)).send({ reason: REASON }).expect(409);
    expect(again.body.message).toBe('Evaluarea a fost deja exclusă.');
  });

  it('leaves the excluded review out of the grade, and shows the team the reason by number only', async () => {
    const s = await setup();
    // Team 1: student 0 (lowest) and student 2 (highest).
    const number = await numberOf(s, 1, s.students[0].id);
    await closeReviews(s);
    expect((await s.students[1].agent.get(`/api/my/results/${s.assignment.id}`).expect(200)).body.grade).toBe(7.43);

    await s.professor.post(exclusionUrl(s, 1, number)).send({ reason: REASON }).expect(200);

    const res = await s.students[1].agent.get(`/api/my/results/${s.assignment.id}`).expect(200);
    expect(res.body.grade).toBe(10);
    expect(res.body.reviewers[number - 1]).toMatchObject({ number, excluded: { reason: REASON, at: expect.any(String) } });
    expect(res.body.reviewers.filter((r: { excluded: unknown }) => r.excluded !== null)).toHaveLength(1);
    const text = JSON.stringify(res.body);
    expect(text).not.toContain(s.prof.id);
    expect(text).not.toContain('prof@test.example');
    for (const student of s.students) {
      expect(text).not.toContain(student.id);
      expect(text).not.toContain(student.email);
    }

    const view = (await s.professor.get(`/api/assignments/${s.assignment.id}/teams/${s.klass.teams[1].id}/results`).expect(200)).body;
    expect(view.grade).toBe(10);
    expect(view.reviewers[number - 1].excluded).toEqual({ reason: REASON, at: expect.any(String) });
  });

  it("gives the excluded review grade 1 in its reviewer's grade, marked excluded", async () => {
    const s = await setup();
    const number = await numberOf(s, 1, s.students[0].id);
    await s.professor.post(exclusionUrl(s, 1, number)).send({ reason: REASON }).expect(200);

    const grading = (await loadGrading(ctx.prisma, { id: s.assignment.id }))!;
    const mine = (await loadReviewerGrades(ctx.prisma, grading)).get(s.students[0].id)!;
    const excluded = await ctx.prisma.review.findFirstOrThrow({ where: { submissionId: s.submissions[1].id, reviewerId: s.students[0].id } });
    expect(mine.reviews.find((r) => r.id === excluded.id)).toMatchObject({ sent: true, grade: 1, counted: true, excluded: true });
    expect(mine.reviews.filter((r) => r.excluded)).toHaveLength(1);
  });

  it('names the submissions where reviewers disagree, until the professor excludes the outlier', async () => {
    const s = await setup();
    const url = `/api/assignments/${s.assignment.id}/grades`;

    const before = (await s.professor.get(url).expect(200)).body;
    expect([...before.disagreements].sort()).toEqual([s.klass.teams[1].id, s.klass.teams[2].id].sort());

    await s.professor.post(exclusionUrl(s, 1, await numberOf(s, 1, s.students[0].id))).send({ reason: REASON }).expect(200);

    const after = (await s.professor.get(url).expect(200)).body;
    expect(after.disagreements).toEqual([s.klass.teams[2].id]);
  });

  it('refuses a new dispute and a feedback rating on an excluded review; an open dispute can still be decided', async () => {
    const s = await setup();
    const number = await numberOf(s, 1, s.students[0].id);
    await closeReviews(s);
    const disputeUrl = `/api/my/results/${s.assignment.id}/disputes`;
    const ARGUMENT = 'Nivelul nu corespunde, proiectul are README complet.';
    await s.students[1].agent.post(disputeUrl).send({ reviewer: number, criterion: 1, argument: ARGUMENT }).expect(200);

    await s.professor.post(exclusionUrl(s, 1, number)).send({ reason: REASON }).expect(200);

    const dispute = await s.students[1].agent.post(disputeUrl).send({ reviewer: number, criterion: 2, argument: ARGUMENT }).expect(409);
    expect(dispute.body.message).toBe('Evaluarea a fost exclusă de profesor și nu se mai poate contesta.');
    const rating = await s.professor
      .put(`/api/assignments/${s.assignment.id}/teams/${s.klass.teams[1].id}/reviews/${number}/rating`)
      .send({ rating: 4 })
      .expect(409);
    expect(rating.body.message).toBe('Evaluarea a fost exclusă de profesor și nu i se mai notează feedback-ul.');

    const [open] = (await s.professor.get(`/api/assignments/${s.assignment.id}/disputes`).expect(200)).body;
    await s.professor
      .post(`/api/assignments/${s.assignment.id}/disputes/${open.id}/decision`)
      .send({ upheld: false, decision: 'Evaluarea e oricum exclusă din notă, deci nu schimbă nimic.' })
      .expect(200);
  });

  it('counts excluded reviews separately on the assignment page and in note.csv', async () => {
    const s = await setup();
    const number = await numberOf(s, 1, s.students[0].id);
    await s.professor.post(exclusionUrl(s, 1, number)).send({ reason: REASON }).expect(200);

    const detail = (await s.professor.get(`/api/assignments/${s.assignment.id}`).expect(200)).body;
    const team = detail.teams.find((t: { id: string }) => t.id === s.klass.teams[1].id);
    expect(team).toMatchObject({ reviewsReceived: 2, reviewsExcluded: 1 });
    expect(detail.teams.find((t: { id: string }) => t.id === s.klass.teams[2].id)).toMatchObject({ reviewsExcluded: 0 });

    const csv = (await s.professor.get(`/api/assignments/${s.assignment.id}/export/note.csv`).expect(200)).text;
    const [header, ...rows] = csv.replace(/^\uFEFF/, '').trim().split('\r\n');
    const columns = header.split(';');
    expect(columns.slice(0, 3)).toEqual(['Echipa', 'Evaluări primite', 'Excluse']);
    const row = rows.map((r) => r.split(';')).find((r) => r[0] === s.klass.teams[1].name)!;
    expect(row.slice(1, 3)).toEqual(['2', '1']);
  });
});
