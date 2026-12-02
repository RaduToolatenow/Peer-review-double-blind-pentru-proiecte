# TODO

Întrebările deschise sunt în [docs/agents/OPEN-QUESTIONS.md](docs/agents/OPEN-QUESTIONS.md).

## S1: checkpoint

- [x] Setup agentic și registru
- [x] Schema bazei de date, diagramă și migrări
- [x] Docker Compose
- [x] Schelet cu autentificare și roluri
- [x] CI cu teste și `ledger-lint.py`
- [x] README și listă de task-uri
- [x] Discuția cu cadrul didactic și `INTERVIEW.md` început (2 dec.; cum ar folosi rezultatele rămâne de consemnat, Q-003)
- [x] Deploy pe un URL public cu HTTPS (D-009)
- [ ] Repo public și push (push-ul e făcut; repo-ul e încă privat)
- [ ] Clarificat cu profesorul materialul pilotului (Q-002)

## S2: build

- [x] Înscriere prin linkul temei, doar cu email `@ulbsibiu.ro` verificat, și „Am uitat parola” (D-010, D-020)
- [x] Limitarea încercărilor de autentificare (D-017, D-018)
- [x] Timp de răspuns egal la login pentru email existent și inexistent (D-017)
- [x] Clase și echipe cu cod, schițe de grile (1–100 criterii), trimiterea către o clasă, grile active cu termene (D-011–D-015)
- [x] Termenele aplicate la predare, evaluare și contestații (cu jobul programat) (D-027)
- [x] Job programat cu pg-boss pentru închiderea fazelor și notificări (D-021, D-024)
- [x] Predări cu link, fișier sau amândouă, în Supabase Storage (D-016, D-032)
- [x] Curățarea metadatelor din PDF, DOCX, PPTX, ODT, ODP și ZIP (D-032); servire prin proxy, fără numele original
- [x] Alocarea evaluatorilor cu toate constrângerile (D-021, D-022)
- [x] Sosiri târzii și retrageri, cu realocare minimală (D-022)
- [x] Evaluare double-blind cu feedback obligatoriu per criteriu (D-023)
- [x] Calibrare și fiabilitatea evaluatorului (D-025)
- [x] Agregarea notelor ca funcție pură (D-025)
- [x] Contestații cu istoric (D-027)
- [x] Nota de evaluator (D-028)
- [x] Pagina de rezultate care explică nota (D-026)
- [x] Export CSV (D-029)
- [x] Adminul adaugă și șterge profesori (D-034)
- [x] Adminul adaugă administratori (D-035)
- [x] RLS pe tabelele din `public`, după lintul Supabase (D-036)
- [x] Comutator de limbă română / engleză (D-037)

## Din interviul cu profesorul (2 dec.)

Deciziile (D-038, D-039, D-040, cu D-025, D-028, D-032 și C-001 extinse), mock-urile confirmate și `INTERVIEW.md` sunt pe branch-ul `feat/interview-changes`. Construcția a fost oprită la cererea utilizatorului; munca neterminată e în două worktree-uri locale, necomisă pe acest branch:

- **Nume în fișiere și „De evaluat” (D-038, D-040)**, worktree `.claude/worktrees/agent-a52e45a9135024a23`, nimic comis:
  - făcut: testele noi pentru căutarea numelor (`api/test/find-names.spec.ts`) și pentru avertisment (`submissions-api.spec.ts`); testele existente care citeau evaluările din `GET /api/my/assignments` mutate pe `GET /api/my/reviews` (`allocation-api`, `reviews-api`, `reviewer-grades-api`); dependența `pdfjs-dist` 6.5.438;
  - de verificat: scriptul de test din `api/package.json` rulează acum jest cu `--experimental-vm-modules` (pentru `pdfjs-dist`), iar o aserție mutată nu mai verifică `submission: null`;
  - de făcut: testele trebuie rulate să pice corect și comise; `find-names.ts` și extragerea textului; migrația `submissions.name_warning`; avertismentul în API și pe card; textele corecte; ruta `GET /api/my/reviews`; pagina „De evaluat” și meniul; „Temele mele” doar cu predarea; documentația.
- **Excludere și dezacord (D-039)**, worktree `.claude/worktrees/agent-a88a1b66ce42478ef`, branch `worker/exclusion`:
  - făcut și comis: testele (`exclusion-api.spec.ts`, `grade.spec.ts`, `schema.spec.ts`);
  - început, necomis: migrația `20261202210000_review_exclusion`, schema Prisma, `grade.ts` (nota și fiabilitatea fără evaluările excluse, nota 1 la evaluator) și `grading.ts`;
  - de făcut: funcția de dezacord, ruta de excludere și mesajele, câmpurile `excluded` și `disagreement` în răspunsuri, paginile de rezultate și a temei, documentația.
- **După ambele:** eticheta „exclusă” pe pagina „De evaluat”, toate verificările, capturi RO și EN, light și dark, merge în `main` cu acordul utilizatorului.

- [ ] Texte corecte despre ce se șterge din fișiere și avertisment când în textul fișierului apare numele de familie al unui membru al echipei (D-038)
- [ ] Profesorul exclude o evaluare din notă, cu motiv; evaluarea exclusă are nota 1 la evaluator (D-039, D-025, D-028)
- [ ] Proiectele unde evaluatorii nu se înțeleg (cel puțin jumătate de scală) apar primele, marcate (D-039)
- [ ] Pagina „De evaluat” pentru student; „Temele mele” doar cu predarea echipei (D-040)
- [ ] Consemnat în `INTERVIEW.md` cum ar folosi profesorul rezultatele (Q-003)

## Opțional

- [ ] Relația din schema Prisma pentru cheia compusă din `disputes`, ca Prisma să nu propună înlocuirea ei (Q-014)
- [ ] Tabelele de pe paginile profesorului (note, evaluatori, rezultate) ca blocuri pe telefon (PATTERN-010)

## S3: finalizare

- [ ] Pilot real: minim 8 predări, fiecare cu minim 2 evaluări; `PILOT.md`
- [x] Minim 3 modificări din feedback-ul colegilor, în `docs/agents/DECISIONS.md` (D-030, D-031, D-033)
  - [x] Verificarea securității parolelor: parole des folosite, repetate sau cu numele din adresă refuzate (D-030, Q-012)
  - [x] Protecție anti-spam la refresh repetat: 120 de cereri pe minut per cont sau IP, apoi 429 (D-031, Q-013)
  - [x] Limita de emailuri pe 15 minute în loc de o oră (D-033)
- [ ] Minim 8 decizii, minim 10 intrări în `AI_LOG.md`, `SUBMISSION.md` (40 de decizii; `AI_LOG.md` și `SUBMISSION.md` nu există încă)
- [ ] Minim 25 de commit-uri pe minim 8 zile diferite (pe 2 dec., pe `origin/main`: 172 de commit-uri, pe 10 zile)
- [ ] Video demo de 3–5 minute
