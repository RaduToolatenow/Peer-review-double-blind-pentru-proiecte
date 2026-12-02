import request from 'supertest';
import { NotificationKind, Role } from '../src/generated/prisma/enums';
import { clearDatabase, createAssignment, createClass, createRubric, createTestApp, createUser, DAY_MS, signedIn, TEST_PASSWORD } from './helpers';

const EN = { 'Accept-Language': 'en' };

describe('messages follow Accept-Language (D-037, C-001)', () => {
  let ctx: Awaited<ReturnType<typeof createTestApp>>;
  const http = () => request(ctx.app.getHttpServer());

  beforeAll(async () => {
    ctx = await createTestApp();
  });

  beforeEach(async () => {
    await clearDatabase(ctx.prisma);
  });

  afterAll(async () => {
    await ctx.close();
  });

  it('answers a wrong login in English for en and in Romanian without the header', async () => {
    const login = { email: 'nimeni@test.example', password: 'o-parola-gresita' };
    const en = await http().post('/api/auth/login').set(EN).send(login).expect(401);
    expect(en.body).toEqual({ statusCode: 401, message: 'Wrong email or password.', error: 'Unauthorized' });

    const ro = await http().post('/api/auth/login').send(login).expect(401);
    expect(ro.body).toEqual({ statusCode: 401, message: 'Email sau parolă greșite.', error: 'Unauthorized' });
  });

  it('writes every message of a refused body in English', async () => {
    const res = await http().post('/api/auth/login').set(EN).send({ email: 'x', password: '' }).expect(400);
    expect(res.body).toEqual({
      statusCode: 400,
      message: ['Enter a valid email address.', 'Enter your password.'],
      error: 'Bad Request',
    });
  });

  it('writes a 409 with a date in English', async () => {
    const { agent, user } = await signedIn(ctx, 'prof@test.example', Role.PROFESSOR);
    const rubric = await createRubric(ctx.prisma, user.id);
    const klass = await createClass(ctx.prisma, user.id);
    await createAssignment(ctx.prisma, user.id, rubric.id, klass.id, new Date(Date.now() - 1 * DAY_MS));

    const res = await agent.post(`/api/rubrics/${rubric.id}/archive`).set(EN).expect(409);
    expect(res.body.error).toBe('Conflict');
    expect(res.body.message).toMatch(/^The rubric can be archived after \d+ [A-Z][a-z]+ \d{4} at \d\d:\d\d\.$/);
  });

  it('writes in-app notifications in English for en and in Romanian without the header', async () => {
    const prof = await createUser(ctx.prisma, 'prof@test.example', TEST_PASSWORD, Role.PROFESSOR);
    const rubric = await createRubric(ctx.prisma, prof.id);
    const klass = await createClass(ctx.prisma, prof.id);
    const assignment = await createAssignment(ctx.prisma, prof.id, rubric.id, klass.id);
    const { agent, user } = await signedIn(ctx, 'student@test.example', Role.STUDENT);
    await ctx.prisma.notification.create({
      data: { userId: user.id, assignmentId: assignment.id, kind: NotificationKind.SUBMISSION_REMINDER },
    });

    const [en] = (await agent.get('/api/my/notifications').set(EN).expect(200)).body.notifications;
    expect(en.title).toBe('Submission closes tomorrow');
    expect(en.text).toMatch(
      /^Your team has not submitted to “Tema de test” yet\. The submission deadline is \d+ [A-Z][a-z]+, \d\d:\d\d\.$/,
    );

    const [ro] = (await agent.get('/api/my/notifications').expect(200)).body.notifications;
    expect(ro.title).toBe('Predarea se închide mâine');
    expect(ro.text).toMatch(/^Echipa ta nu a predat încă la „Tema de test”\. Termenul de predare e pe /);
  });

  it('writes a success message in English for en', async () => {
    const res = await http().post('/api/auth/forgot-password').set(EN).send({ email: 'ana.pop@ulbsibiu.ro' }).expect(202);
    expect(res.body).toEqual({
      message:
        'If an account exists for this address, we have sent you a link to set a new password. Check your Spam folder too.',
    });
  });
});
