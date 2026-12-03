import request from 'supertest';
import { AllocationService } from '../src/allocation/allocation.service';
import { ReviewStatus, Role } from '../src/generated/prisma/enums';
import { loadGrading, loadReviewerGrades } from '../src/grades/grading';
import { FILE_STORE, FileStore } from '../src/submissions/file-store';
import { clearDatabase, createAssignment, createClass, createRubric, createTestApp, DAY_MS, signedIn } from './helpers';

type Agent = ReturnType<typeof request.agent>;

const GOOD = 'Structura e clară, dar lipsesc testele pentru formular.';
const REASON = 'Proiectul merită mai mult decât arată evaluările.';
const CANCEL = 'Revin la nota calculată după contestații.';
const ARGUMENT = 'Nivelul nu corespunde, proiectul are README complet.';

describe("the professor overrides a team's grade (D-042)", () => {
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
   * Three solo teams, a rubric with one criterion of levels 1 to 4, an assignment (k = 2), so each
   * student reviews the two other submissions: student 0 answers the lowest level, the others the
   * highest. The review deadline is passed unless `open` is set.
   */
  async function setup(open = false) {
    const { agent: professor, user: prof } = await signedIn(ctx, 'prof@test.example', Role.PROFESSOR);
    const rubric = await createRubric(ctx.prisma, prof.id);
    const levels = [...rubric.criteria[0].levels].sort((a, b) => a.score - b.score);
    const klass = await createClass(ctx.prisma, prof.id, 3);
    const assignment = await createAssignment(ctx.prisma, prof.id, rubric.id, klass.id, new Date(Date.now() + 3 * DAY_MS));
    const students: { agent: Agent; id: string }[] = [];
    for (let t = 0; t < 3; t += 1) {
      const { agent, user } = await signedIn(ctx, `s${t}@test.example`, Role.STUDENT);
      await ctx.prisma.teamMember.create({ data: { teamId: klass.teams[t].id, classId: klass.id, userId: user.id } });
      const fileKey = `f${t}.pdf`;
      await files.put(fileKey, Buffer.from('%PDF-1.4 test'), 'application/pdf');
      await ctx.prisma.submission.create({
        data: { assignmentId: assignment.id, teamId: klass.teams[t].id, link: `https://p${t}.example`, fileKey, fileType: 'pdf' },
      });
      students.push({ agent, id: user.id });
    }
    await allocation.allocateDue(new Date(Date.now() + 5 * DAY_MS));
    for (const [index, student] of students.entries()) {
      const level = index === 0 ? levels[0] : levels[levels.length - 1];
      for (const r of await ctx.prisma.review.findMany({ where: { reviewerId: student.id } })) {
        await student.agent
          .post(`/api/my/reviews/${r.id}`)
          .send({ scores: [{ criterionId: rubric.criteria[0].id, levelId: level.id, feedback: GOOD }] })
          .expect(200);
      }
    }
    if (!open) {
      await ctx.prisma.assignment.update({ where: { id: assignment.id }, data: { reviewDeadline: new Date(Date.now() - 1000) } });
    }
    return { professor, prof, klass, assignment, students, levels };
  }

  type Setup = Awaited<ReturnType<typeof setup>>;

  function overrideUrl(s: Setup, team: number) {
    return `/api/assignments/${s.assignment.id}/teams/${s.klass.teams[team].id}/grade-overrides`;
  }

  function professorResults(s: Setup, team: number) {
    return s.professor.get(`/api/assignments/${s.assignment.id}/teams/${s.klass.teams[team].id}/results`).expect(200);
  }

  it("lets only the assignment's professor override, after the review deadline", async () => {
    const s = await setup(true);
    const early = await s.professor.post(overrideUrl(s, 1)).send({ grade: 9, reason: REASON }).expect(409);
    expect(early.body.message).toBe('Nota se poate suprascrie după termenul de evaluare.');

    await ctx.prisma.assignment.update({ where: { id: s.assignment.id }, data: { reviewDeadline: new Date(Date.now() - 1000) } });
    const { agent: other } = await signedIn(ctx, 'other@test.example', Role.PROFESSOR);
    await s.students[0].agent.post(overrideUrl(s, 1)).send({ grade: 9, reason: REASON }).expect(403);
    await other.post(overrideUrl(s, 1)).send({ grade: 9, reason: REASON }).expect(404);

    const res = await s.professor.post(overrideUrl(s, 1)).send({ grade: 9, reason: `  ${REASON}  ` }).expect(200);
    expect(res.body.grade).toBe(9);
    expect(res.body.override).toEqual({ grade: 9, reason: REASON, at: expect.any(String) });
  });

  it('refuses a grade outside 1–10 or with more than 2 decimals, and a short reason', async () => {
    const s = await setup();
    for (const grade of [0.99, 10.01, 7.125, '8', undefined]) {
      const res = await s.professor.post(overrideUrl(s, 1)).send({ grade, reason: REASON }).expect(400);
      // The ValidationPipe answers a list (type, decimals), the database a single message (range).
      expect([res.body.message].flat()).toEqual(['Alege o notă între 1 și 10, cu cel mult 2 zecimale.']);
    }
    const short = await s.professor.post(overrideUrl(s, 1)).send({ grade: 9, reason: `  ${'x'.repeat(19)}  ` }).expect(400);
    expect(short.body.message).toBe('Scrie un motiv de cel puțin 20 de caractere.');
    const english = await s.professor
      .post(overrideUrl(s, 1))
      .set('Accept-Language', 'en')
      .send({ grade: 11, reason: REASON })
      .expect(400);
    expect(english.body.message).toBe('Choose a grade from 1 to 10, with at most 2 decimals.');
    expect((await professorResults(s, 1)).body.override).toBeNull();
  });

  it('replaces an override with a new one, and a cancellation brings the computed grade back', async () => {
    const s = await setup();
    const computed = (await professorResults(s, 1)).body.computedGrade;
    expect(typeof computed).toBe('number');

    const nothing = await s.professor.post(overrideUrl(s, 1)).send({ grade: null, reason: CANCEL }).expect(409);
    expect(nothing.body.message).toBe('Nota nu este suprascrisă, deci nu e nimic de anulat.');

    await s.professor.post(overrideUrl(s, 1)).send({ grade: 9, reason: REASON }).expect(200);
    const second = await s.professor.post(overrideUrl(s, 1)).send({ grade: 7.25, reason: REASON }).expect(200);
    expect(second.body).toMatchObject({ grade: 7.25, computedGrade: computed, override: { grade: 7.25 } });

    const cancelled = await s.professor.post(overrideUrl(s, 1)).send({ grade: null, reason: CANCEL }).expect(200);
    expect(cancelled.body).toMatchObject({ grade: computed, computedGrade: computed, override: null });
    expect(cancelled.body.overrides.map((o: { grade: number | null }) => o.grade)).toEqual([9, 7.25, null]);
    await s.professor.post(overrideUrl(s, 1)).send({ grade: null, reason: CANCEL }).expect(409);
  });

  it('shows the team the grade, the reason, the computed grade and the history, never who set it', async () => {
    const s = await setup();
    await s.professor.post(overrideUrl(s, 1)).send({ grade: 8, reason: REASON }).expect(200);
    await s.professor.post(overrideUrl(s, 1)).send({ grade: 9.5, reason: REASON }).expect(200);

    const res = await s.students[1].agent.get(`/api/my/results/${s.assignment.id}`).expect(200);
    expect(res.body.grade).toBe(9.5);
    expect(res.body.override).toEqual({ grade: 9.5, reason: REASON, at: expect.any(String) });
    expect(res.body.overrides).toEqual([
      { grade: 8, reason: REASON, at: expect.any(String) },
      { grade: 9.5, reason: REASON, at: expect.any(String) },
    ]);
    expect(typeof res.body.computedGrade).toBe('number');
    expect(JSON.stringify(res.body)).not.toContain(s.prof.id);

    const list = await s.students[1].agent.get('/api/my/results').expect(200);
    expect(list.body[0].grade).toBe(9.5);
    // The other teams keep their computed grade.
    const untouched = await s.students[2].agent.get(`/api/my/results/${s.assignment.id}`).expect(200);
    expect(untouched.body).toMatchObject({ override: null, overrides: [] });
    expect(untouched.body.grade).toBe(untouched.body.computedGrade);
  });

  it('lets disputes go on, an upheld one changing only the computed grade', async () => {
    const s = await setup();
    await s.professor.post(overrideUrl(s, 1)).send({ grade: 6, reason: REASON }).expect(200);
    const before = (await professorResults(s, 1)).body.computedGrade;
    const low = (await ctx.prisma.review.findMany({
      where: { submission: { teamId: s.klass.teams[1].id }, status: ReviewStatus.SUBMITTED },
      orderBy: { id: 'asc' },
    })).findIndex((r) => r.reviewerId === s.students[0].id) + 1;

    await s.students[1].agent
      .post(`/api/my/results/${s.assignment.id}/disputes`)
      .send({ reviewer: low, criterion: 1, argument: ARGUMENT })
      .expect(200);
    const [open] = (await s.professor.get(`/api/assignments/${s.assignment.id}/disputes`).expect(200)).body;
    await s.professor
      .post(`/api/assignments/${s.assignment.id}/disputes/${open.id}/decision`)
      .send({ upheld: true, levelId: s.levels[s.levels.length - 1].id, decision: 'Am verificat: README-ul este complet.' })
      .expect(200);

    const after = (await professorResults(s, 1)).body;
    expect(after.computedGrade).toBeGreaterThan(before);
    expect(after.grade).toBe(6);
  });

  it("counts the override in the student's final grade", async () => {
    const s = await setup();
    await s.professor.patch(`/api/assignments/${s.assignment.id}`).send({ reviewerWeight: 10 }).expect(200);
    await s.professor.post(overrideUrl(s, 1)).send({ grade: 9, reason: REASON }).expect(200);
    await ctx.prisma.assignment.update({ where: { id: s.assignment.id }, data: { disputeDeadline: new Date(Date.now() - 500) } });

    const res = await s.students[1].agent.get(`/api/my/results/${s.assignment.id}`).expect(200);
    expect(res.body.finalGrade).toMatchObject({ weight: 10, projectGrade: 9 });
  });

  it('shows the override on the assignment page, marked, and in note.csv beside the computed grade', async () => {
    const s = await setup();
    const computed = (await professorResults(s, 1)).body.computedGrade;
    await s.professor.post(overrideUrl(s, 1)).send({ grade: 9.25, reason: REASON }).expect(200);

    const grades = (await s.professor.get(`/api/assignments/${s.assignment.id}/grades`).expect(200)).body;
    const team = grades.submissions.find((x: { teamId: string }) => x.teamId === s.klass.teams[1].id);
    expect(team.grade).toBe(9.25);
    expect(grades.overridden).toEqual([{ teamId: s.klass.teams[1].id, computedGrade: computed }]);

    const csv = (await s.professor.get(`/api/assignments/${s.assignment.id}/export/note.csv`).expect(200)).text;
    const [header, ...rows] = csv.replace(/^﻿/, '').trim().split('\r\n');
    const columns = header.split(';');
    const row = rows.map((r) => r.split(';')).find((r) => r[0] === s.klass.teams[1].name)!;
    expect(row[columns.indexOf('Nota (1–10)')]).toBe('9,25');
    expect(row[columns.indexOf('Nota calculată (1–10)')]).toBe(computed.toFixed(2).replace('.', ','));
  });

  it('changes neither reliability nor reviewer grades', async () => {
    const s = await setup();
    const grading = async () => {
      const g = (await loadGrading(ctx.prisma, { id: s.assignment.id }))!;
      return { reliability: [...g.reliability.entries()], reviewers: [...(await loadReviewerGrades(ctx.prisma, g)).entries()] };
    };
    const before = await grading();
    await s.professor.post(overrideUrl(s, 1)).send({ grade: 2, reason: REASON }).expect(200);
    expect(await grading()).toEqual(before);
  });

  it('never changes a written override', async () => {
    const s = await setup();
    await s.professor.post(overrideUrl(s, 1)).send({ grade: 9, reason: REASON }).expect(200);
    await expect(ctx.prisma.$executeRaw`UPDATE "grade_overrides" SET "grade" = 10`).rejects.toThrow(/grade override never changes/);
  });
});
