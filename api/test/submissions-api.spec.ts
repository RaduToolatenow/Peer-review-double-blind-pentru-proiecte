import { randomBytes } from 'node:crypto';
import { existsSync, readdirSync, rmSync } from 'node:fs';
import { strToU8, zipSync } from 'fflate';
import { PDFDocument, StandardFonts } from 'pdf-lib';
import request from 'supertest';
import { Role } from '../src/generated/prisma/enums';
import { submissionView } from '../src/submissions/submissions.service';
import { UploadQueue } from '../src/submissions/upload-queue';
import {
  clearDatabase,
  createAssignment,
  createClass,
  createRubric,
  createTestApp,
  createUser,
  DAY_MS,
  signedIn,
  TEST_PASSWORD,
  TEST_FILE_DIR,
} from './helpers';

const LINK = 'https://proiect-anonim.onrender.com';

async function pdf(author = 'Popescu Andrei'): Promise<Buffer> {
  const doc = await PDFDocument.create();
  doc.setAuthor(author);
  doc.addPage();
  return Buffer.from(await doc.save({ useObjectStreams: false }));
}

/** A PDF whose single page says `text`. */
async function pdfWithText(text: string): Promise<Buffer> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  doc.addPage().drawText(text, { x: 50, y: 700, font, size: 12 });
  return Buffer.from(await doc.save({ useObjectStreams: false }));
}

function docx(): Buffer {
  return Buffer.from(
    zipSync({
      '[Content_Types].xml': strToU8('<Types/>'),
      'word/document.xml': strToU8('<w:document xmlns:w="w"><w:body/></w:document>'),
      'docProps/core.xml': strToU8('<cp:coreProperties xmlns:cp="cp" xmlns:dc="dc"><dc:creator>Popescu Andrei</dc:creator></cp:coreProperties>'),
    }),
  );
}

function openDocument(kind: 'text' | 'presentation'): Buffer {
  return Buffer.from(
    zipSync({
      mimetype: [strToU8(`application/vnd.oasis.opendocument.${kind}`), { level: 0 }],
      'content.xml': [strToU8('<office:document-content xmlns:office="o"/>'), {}],
      'meta.xml': [strToU8('<office:document-meta xmlns:office="o" xmlns:dc="dc"><office:meta><dc:creator>Popescu Andrei</dc:creator></office:meta></office:document-meta>'), {}],
    }),
  );
}

describe('submissions API (D-016)', () => {
  let ctx: Awaited<ReturnType<typeof createTestApp>>;

  beforeAll(async () => {
    ctx = await createTestApp();
  });

  beforeEach(async () => {
    await clearDatabase(ctx.prisma);
    rmSync(TEST_FILE_DIR, { recursive: true, force: true });
  });

  afterAll(async () => {
    await ctx.close();
  });

  /** A professor, a class with two teams, a student in team 1 and an open assignment. */
  async function setup(options: { submissionOpen?: boolean } = {}) {
    const { agent: professor, user: prof } = await signedIn(ctx, 'prof@test.example', Role.PROFESSOR);
    const { agent: student, user: me } = await signedIn(ctx, 'student@test.example', Role.STUDENT);
    const rubric = await createRubric(ctx.prisma, prof.id);
    const klass = await createClass(ctx.prisma, prof.id, 2);
    const reviewDeadline = new Date(Date.now() + (options.submissionOpen === false ? 1 : 14) * DAY_MS);
    const assignment = await createAssignment(ctx.prisma, prof.id, rubric.id, klass.id, reviewDeadline);
    await ctx.prisma.teamMember.create({ data: { teamId: klass.teams[0].id, classId: klass.id, userId: me.id } });
    return { professor, student, me, klass, assignment };
  }

  const submit = (agent: ReturnType<typeof request.agent>, assignmentId: string, file?: Buffer, name = 'proiect.pdf') => {
    const req = agent
      .put(`/api/my/assignments/${assignmentId}/submission`)
      .field('link', LINK)
      .field('description', 'Aplicația noastră');
    return file ? req.attach('file', file, name) : req;
  };

  it("lists the student's assignments with no submission yet", async () => {
    const { student, assignment } = await setup();

    const res = await student.get('/api/my/assignments').expect(200);
    expect(res.body).toEqual([
      expect.objectContaining({ id: assignment.id, teamName: 'Echipa 1', phase: 'submission', submission: null }),
    ]);
  });

  it('stores a cleaned file and serves it under a generic name', async () => {
    const { student, assignment } = await setup();

    const res = await submit(student, assignment.id, await pdf()).expect(200);
    expect(res.body.submission).toMatchObject({ link: LINK, description: 'Aplicația noastră', fileType: 'pdf' });

    const file = await student.get(res.body.submission.fileUrl).buffer(true).expect(200);
    expect(file.headers['content-type']).toBe('application/pdf');
    expect(file.headers['content-disposition']).toMatch(/^attachment; filename="predare-[a-z0-9]{8}\.pdf"$/);
    expect(file.body.toString('latin1')).not.toContain('Popescu');
  });

  it('replaces the submission and deletes the old file', async () => {
    const { student, assignment } = await setup();

    await submit(student, assignment.id, await pdf()).expect(200);
    const second = await submit(student, assignment.id, docx(), 'proiect.docx').expect(200);

    expect(second.body.submission.fileType).toBe('docx');
    expect(await ctx.prisma.submission.count()).toBe(1);
    expect(readdirSync(TEST_FILE_DIR)).toHaveLength(1);
  });

  it('refuses a bad link, a wrong type and a file over 10 MB', async () => {
    const { student, assignment } = await setup();
    const url = `/api/my/assignments/${assignment.id}/submission`;

    const badLink = await student.put(url).field('link', 'proiect.ro').attach('file', await pdf(), 'p.pdf').expect(400);
    expect(badLink.body.message).toContain('Linkul începe cu http:// sau https://.');

    const fake = await submit(student, assignment.id, Buffer.from('nu sunt pdf'), 'fals.pdf').expect(400);
    expect(fake.body.message).toBe('Fișierul trebuie să fie PDF, DOCX, PPTX, ODT, ODP sau ZIP.');

    const big = await submit(student, assignment.id, Buffer.alloc(10 * 1024 * 1024 + 1), 'mare.pdf').expect(413);
    expect(big.body.message).toBe('Fișierul are cel mult 10 MB.');
  });

  describe('a link, a file or both (D-032)', () => {
    const NEITHER = 'Pune linkul proiectului, fișierul sau amândouă.';
    const put = (agent: ReturnType<typeof request.agent>, assignmentId: string, link: string, file?: Buffer) => {
      const req = agent.put(`/api/my/assignments/${assignmentId}/submission`).field('link', link);
      return file ? req.attach('file', file, 'proiect.pdf') : req;
    };

    it('accepts only a link, with no file stored', async () => {
      const { student, assignment } = await setup();

      const res = await put(student, assignment.id, LINK).expect(200);
      expect(res.body.submission).toMatchObject({ link: LINK, fileType: null, fileUrl: null });
      expect(existsSync(TEST_FILE_DIR) ? readdirSync(TEST_FILE_DIR) : []).toHaveLength(0);
    });

    it('accepts only a file, with no link', async () => {
      const { student, assignment } = await setup();

      const res = await put(student, assignment.id, '   ', await pdf()).expect(200);
      expect(res.body.submission).toMatchObject({ link: null, fileType: 'pdf' });
      await student.get(res.body.submission.fileUrl).expect(200);
    });

    it('refuses a first submission with neither, and creates nothing', async () => {
      const { student, assignment } = await setup();

      const res = await put(student, assignment.id, '').expect(409);
      expect(res.body.message).toBe(NEITHER);
      expect(await ctx.prisma.submission.count()).toBe(0);
    });

    it('keeps the submitted file when a replacement sends only a new link', async () => {
      const { student, assignment } = await setup();
      const first = await put(student, assignment.id, LINK, await pdf()).expect(200);

      const second = await put(student, assignment.id, 'https://alt-proiect.onrender.com').expect(200);
      expect(second.body.submission).toMatchObject({ link: 'https://alt-proiect.onrender.com', fileType: 'pdf' });
      expect(second.body.submission.fileUrl).toBe(first.body.submission.fileUrl);
      await student.get(second.body.submission.fileUrl).expect(200);
      expect(readdirSync(TEST_FILE_DIR)).toHaveLength(1);
    });

    it('removes the link and keeps the file when a replacement sends an empty link and no file', async () => {
      const { student, assignment } = await setup();
      await put(student, assignment.id, LINK, await pdf()).expect(200);

      const res = await put(student, assignment.id, '').expect(200);
      expect(res.body.submission).toMatchObject({ link: null, fileType: 'pdf' });
      await student.get(res.body.submission.fileUrl).expect(200);
    });

    it('refuses to remove the link of a submission that has no file', async () => {
      const { student, assignment } = await setup();
      await put(student, assignment.id, LINK).expect(200);

      const res = await put(student, assignment.id, '').expect(409);
      expect(res.body.message).toBe(NEITHER);
      const stored = await ctx.prisma.submission.findFirstOrThrow();
      expect(stored.link).toBe(LINK);
    });

    it('replaces the file and deletes the old one when a replacement sends a new file and no link', async () => {
      const { student, assignment } = await setup();
      await put(student, assignment.id, LINK, await pdf()).expect(200);
      const before = readdirSync(TEST_FILE_DIR);

      const res = await put(student, assignment.id, '', docx()).expect(200);
      expect(res.body.submission).toMatchObject({ link: null, fileType: 'docx' });
      const after = readdirSync(TEST_FILE_DIR);
      expect(after).toHaveLength(1);
      expect(after).not.toEqual(before);
    });

    it('answers 404 for the file of a submission with only a link', async () => {
      const { student, professor, assignment } = await setup();
      const res = await put(student, assignment.id, LINK).expect(200);

      await student.get(`/api/submissions/${res.body.submission.id}/file`).expect(404);
      await professor.get(`/api/submissions/${res.body.submission.id}/file`).expect(404);
    });

    it('shows the professor a submission with only a link, and no file URL', async () => {
      const { student, professor, assignment } = await setup();
      await put(student, assignment.id, LINK).expect(200);

      const detail = await professor.get(`/api/assignments/${assignment.id}`).expect(200);
      expect(detail.body.teams[0]).toMatchObject({ submitted: true, link: LINK, fileUrl: null });
    });

    it('gives reviewers and the calibration no file URL when there is no file', () => {
      const view = submissionView({
        id: '00000000-0000-4000-8000-000000000000',
        link: LINK,
        description: null,
        fileType: null,
        submittedAt: new Date(),
        updatedAt: new Date(),
      });
      expect(view).toMatchObject({ link: LINK, fileType: null, fileUrl: null });
    });
  });

  it('refuses a submission after the submission deadline', async () => {
    const { student, assignment } = await setup({ submissionOpen: false });

    const res = await submit(student, assignment.id, await pdf()).expect(409);
    expect(res.body.message).toBe('Termenul de predare a trecut.');
  });

  it('refuses a student outside the class or in a team the assignment leaves out', async () => {
    const { student, assignment, klass } = await setup();
    const { agent: stranger } = await signedIn(ctx, 'altul@test.example', Role.STUDENT);
    await submit(stranger, assignment.id, await pdf()).expect(404);

    await ctx.prisma.assignment.update({ where: { id: assignment.id }, data: { rubricAppliesTo: 'SELECTED' } });
    await ctx.prisma.assignmentTeam.create({
      data: { assignmentId: assignment.id, teamId: klass.teams[1].id, classId: klass.id },
    });
    const left = await submit(student, assignment.id, await pdf()).expect(403);
    expect(left.body.message).toBe('Echipa ta nu este evaluată la această temă.');
    // Q-011: a member of a team left out still reviews, so they see the assignment as a reviewer only,
    // and only in "De evaluat" (D-040).
    const list = (await student.get('/api/my/reviews').expect(200)).body;
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ id: assignment.id, teamName: null, canWithdraw: true });
    expect((await student.get('/api/my/assignments').expect(200)).body).toEqual([]);
  });

  it('lets the professor and the team download, and nobody else', async () => {
    const { professor, student, assignment } = await setup();
    const res = await submit(student, assignment.id, await pdf()).expect(200);
    const fileUrl = res.body.submission.fileUrl;

    await professor.get(fileUrl).expect(200);
    const { agent: other } = await signedIn(ctx, 'altul@test.example', Role.STUDENT);
    await other.get(fileUrl).expect(404);
    const { agent: otherProf } = await signedIn(ctx, 'alt-prof@test.example', Role.PROFESSOR);
    await otherProf.get(fileUrl).expect(404);
  });

  it('shows the professor the submission but never who submitted it (D-014)', async () => {
    const { professor, student, me, assignment } = await setup();
    await submit(student, assignment.id, await pdf()).expect(200);

    const detail = await professor.get(`/api/assignments/${assignment.id}`).expect(200);
    expect(detail.body.teams[0]).toMatchObject({ submitted: true, link: LINK, description: 'Aplicația noastră' });
    expect(detail.body.teams[0].fileUrl).toMatch(/^\/api\/submissions\/.+\/file$/);
    expect(JSON.stringify(detail.body)).not.toContain(me.id);
    expect(JSON.stringify(detail.body)).not.toContain('student@test.example');
  });

  it('accepts PPTX, ODT, ODP and ZIP, and serves each with its type under a generic name (D-032)', async () => {
    const { professor, student, assignment } = await setup();
    const files = {
      pptx: {
        file: Buffer.from(zipSync({ '[Content_Types].xml': strToU8('<Types/>'), 'ppt/presentation.xml': strToU8('<p:presentation xmlns:p="p"/>') })),
        type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      },
      odt: { file: openDocument('text'), type: 'application/vnd.oasis.opendocument.text' },
      odp: { file: openDocument('presentation'), type: 'application/vnd.oasis.opendocument.presentation' },
      zip: { file: Buffer.from(zipSync({ 'proiect-popescu/index.js': strToU8('console.log(1)') })), type: 'application/zip' },
    };
    for (const [fileType, { file, type }] of Object.entries(files)) {
      const res = await submit(student, assignment.id, file, `proiectul-meu.${fileType}`).expect(200);
      expect(res.body.submission.fileType).toBe(fileType);
      const download = await professor.get(res.body.submission.fileUrl).expect(200);
      expect(download.headers['content-type']).toBe(type);
      expect(download.headers['content-disposition']).toMatch(new RegExp(`^attachment; filename="predare-[0-9a-f]{8}\\.${fileType}"$`));
    }
  });

  it('accepts a ZIP up to 20 MB, other files up to 10 MB, and refuses anything over 20 MB (D-032)', async () => {
    const { student, assignment } = await setup();

    const bigZip = Buffer.from(zipSync({ 'proiect/date.bin': [new Uint8Array(randomBytes(11 * 1024 * 1024)), { level: 0 }] }));
    const ok = await submit(student, assignment.id, bigZip, 'proiect.zip').expect(200);
    expect(ok.body.submission.fileType).toBe('zip');

    const bigPdf = Buffer.concat([await pdf(), Buffer.alloc(10 * 1024 * 1024)]);
    const pdfRes = await submit(student, assignment.id, bigPdf, 'mare.pdf').expect(413);
    expect(pdfRes.body.message).toBe('Fișierul are cel mult 10 MB.');

    const huge = await submit(student, assignment.id, Buffer.alloc(20 * 1024 * 1024 + 1), 'imens.zip').expect(413);
    expect(huge.body.message).toBe('Arhiva ZIP are cel mult 20 MB, celelalte fișiere cel mult 10 MB.');
  });

  it('refuses a ZIP with too many entries and stores nothing (D-032)', async () => {
    const { student, assignment } = await setup();
    const many: Record<string, Uint8Array> = {};
    for (let i = 0; i <= 20_000; i += 1) many[`f${i}.txt`] = new Uint8Array(0);

    const res = await submit(student, assignment.id, Buffer.from(zipSync(many)), 'proiect.zip').expect(400);
    expect(res.body.message).toBe('Arhiva ZIP e prea mare după dezarhivare (cel mult 100 MB și 20.000 de fișiere).');
    expect(await ctx.prisma.submission.count()).toBe(0);
    // Building 20,001 entries is slow on the CI runner; the server refuses them fast.
  }, 30_000);

  it('refuses a DOCX that unpacks to over 100 MB and stores nothing (D-032, code review)', async () => {
    const { student, assignment } = await setup();
    const file = Buffer.from(docx());
    let end = file.length - 22;
    while (file.readUInt32LE(end) !== 0x06054b50) end -= 1;
    let at = file.readUInt32LE(end + 16);
    for (let i = 0; i < file.readUInt16LE(end + 10); i += 1) {
      const nameLength = file.readUInt16LE(at + 28);
      if (file.toString('utf8', at + 46, at + 46 + nameLength) === 'word/document.xml') file.writeUInt32LE(250 * 1024 * 1024, at + 24);
      at += 46 + nameLength + file.readUInt16LE(at + 30) + file.readUInt16LE(at + 32);
    }

    const res = await submit(student, assignment.id, file, 'proiect.docx').expect(400);
    expect(res.body.message).toBe('Arhiva ZIP e prea mare după dezarhivare (cel mult 100 MB și 20.000 de fișiere).');
    expect(await ctx.prisma.submission.count()).toBe(0);
  });

  it('keeps exactly the stored file the submission points to when two members replace it at once (code review)', async () => {
    const { student, klass, assignment } = await setup();
    const { agent: mate, user: mateUser } = await signedIn(ctx, 'coleg@test.example', Role.STUDENT);
    await ctx.prisma.teamMember.create({ data: { teamId: klass.teams[0].id, classId: klass.id, userId: mateUser.id } });
    await submit(student, assignment.id, await pdf()).expect(200);

    for (let round = 0; round < 3; round += 1) {
      await Promise.all([submit(student, assignment.id, await pdf()).expect(200), submit(mate, assignment.id, docx(), 'p.docx').expect(200)]);
    }

    const row = await ctx.prisma.submission.findFirstOrThrow();
    expect(readdirSync(TEST_FILE_DIR)).toEqual([row.fileKey]);
  });

  describe('names written in the file (D-038)', () => {
    /** A teammate whose email gives the surname Popescu. */
    async function withPopescu() {
      const s = await setup();
      const mate = await createUser(ctx.prisma, 'ion.popescu@test.example', TEST_PASSWORD, Role.STUDENT);
      await ctx.prisma.teamMember.create({ data: { teamId: s.klass.teams[0].id, classId: s.klass.id, userId: mate.id } });
      return s;
    }

    it("saves and returns a warning when a member's surname is in the file, and a new clean file clears it", async () => {
      const { student, assignment } = await withPopescu();

      const res = await submit(student, assignment.id, await pdfWithText('Realizat de Ion Popescu')).expect(200);
      expect(res.body.submission.nameWarning).toEqual([{ surname: 'Popescu', page: 1 }]);
      const list = (await student.get('/api/my/assignments').expect(200)).body;
      expect(list[0].submission.nameWarning).toEqual([{ surname: 'Popescu', page: 1 }]);
      expect((await ctx.prisma.submission.findFirstOrThrow()).nameWarning).toEqual([{ surname: 'Popescu', page: 1 }]);

      const clean = await submit(student, assignment.id, await pdfWithText('Proiect anonim')).expect(200);
      expect(clean.body.submission.nameWarning).toBeNull();
      expect((await ctx.prisma.submission.findFirstOrThrow()).nameWarning).toBeNull();
    });

    it('keeps the warning when a replacement sends no new file', async () => {
      const { student, assignment } = await withPopescu();
      await submit(student, assignment.id, await pdfWithText('Realizat de Ion Popescu')).expect(200);

      const kept = await student.put(`/api/my/assignments/${assignment.id}/submission`).field('link', LINK).expect(200);
      expect(kept.body.submission.nameWarning).toEqual([{ surname: 'Popescu', page: 1 }]);
    });

    it('says which file of a ZIP holds the surname', async () => {
      const { student, assignment } = await withPopescu();
      const zip = Buffer.from(zipSync({ 'proiect-x/README.md': strToU8('Echipa: Ion Popescu') }));

      const res = await submit(student, assignment.id, zip, 'proiect.zip').expect(200);
      expect(res.body.submission.nameWarning).toEqual([{ surname: 'Popescu', file: 'proiect/README.md' }]);
    });

    it('never shows the warning to the professor or a reviewer', async () => {
      const { professor, student, klass, assignment } = await withPopescu();
      const res = await submit(student, assignment.id, await pdfWithText('Realizat de Ion Popescu')).expect(200);
      const { agent: reviewer, user } = await signedIn(ctx, 'evaluator@test.example', Role.STUDENT);
      await ctx.prisma.teamMember.create({ data: { teamId: klass.teams[1].id, classId: klass.id, userId: user.id } });
      const review = await ctx.prisma.review.create({ data: { submissionId: res.body.submission.id, reviewerId: user.id } });

      const seen = [
        (await professor.get(`/api/assignments/${assignment.id}`).expect(200)).body,
        (await reviewer.get(`/api/my/reviews/${review.id}`).expect(200)).body,
        (await reviewer.get('/api/my/assignments').expect(200)).body,
        (await reviewer.get('/api/my/reviews').expect(200)).body,
      ];
      for (const body of seen) {
        expect(JSON.stringify(body)).not.toContain('nameWarning');
        expect(JSON.stringify(body)).not.toContain('Popescu');
      }
    });
  });

  describe('one upload at a time (D-044)', () => {
    const queue = () => ctx.app.get(UploadQueue);
    const done = (req: request.Test) => new Promise<request.Response>((resolve, reject) => req.end((e, r) => (e ? reject(e) : resolve(r))));

    it("waits while another account's upload runs, then submits; a refused file frees the slot too", async () => {
      const { student, assignment } = await setup();
      await queue().acquire('alt-cont');
      let finished = false;
      const pending = done(submit(student, assignment.id, await pdf())).then((r) => ((finished = true), r));
      await new Promise((resolve) => setTimeout(resolve, 300));
      expect(finished).toBe(false);

      queue().release('alt-cont');
      expect((await pending).status).toBe(200);
      await submit(student, assignment.id, Buffer.from('nu e un fișier cunoscut'), 'x.pdf').expect(400);
      await submit(student, assignment.id, await pdf()).expect(200);
    });

    it('refuses a second upload from the same account at once with 429, in both languages', async () => {
      const { student, me, assignment } = await setup();
      await queue().acquire(me.id);
      try {
        const ro = await submit(student, assignment.id, await pdf()).expect(429);
        expect(ro.body.message).toBe('Ai deja un fișier în curs de încărcare. Așteaptă să se termine.');
        const en = await submit(student, assignment.id, await pdf()).set('Accept-Language', 'en').expect(429);
        expect(en.body.message).toBe('You already have a file uploading. Wait for it to finish.');
      } finally {
        queue().release(me.id);
      }
    });

    it('answers 503 with Retry-After when 10 uploads already wait', async () => {
      const { student, assignment } = await setup();
      await queue().acquire('ruleaza');
      const waiting = Array.from({ length: 10 }, (_, i) => queue().acquire(`asteapta-${i}`));
      try {
        const res = await submit(student, assignment.id, await pdf()).expect(503);
        expect(res.headers['retry-after']).toBe('60');
        expect(res.body.message).toBe('Serverul primește alte fișiere acum. Încearcă din nou peste un minut.');
      } finally {
        queue().release('ruleaza');
        for (let i = 0; i < 10; i += 1) {
          await waiting[i];
          queue().release(`asteapta-${i}`);
        }
      }
    });
  });

  it('is only for students', async () => {
    const { professor } = await setup();
    await professor.get('/api/my/assignments').expect(403);
    await professor.get('/api/my/reviews').expect(403);
  });
});
