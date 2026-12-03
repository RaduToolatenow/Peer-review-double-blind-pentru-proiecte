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
- [x] Repo public și push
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

- [x] Texte corecte despre ce se șterge din fișiere și avertisment când în textul fișierului apare numele de familie al unui membru al echipei (D-038)
- [x] Profesorul exclude o evaluare din notă, cu motiv; evaluarea exclusă are nota 1 la evaluator (D-039, D-025, D-028)
- [x] Proiectele unde evaluatorii nu se înțeleg (cel puțin jumătate de scală) apar primele, marcate (D-039)
- [x] Pagina „De evaluat” pentru student; „Temele mele” doar cu predarea echipei (D-040)
- [x] Consemnat în `INTERVIEW.md` cum ar folosi profesorul rezultatele (Q-003)
- [x] Evaluarea exclusă: numărată separat la „Evaluări primite”, fără contestații noi și fără notă pentru feedback (D-039)
- [x] Nota finală a studentului cu procentul notei de evaluator ales de profesor (D-041)

## Din fișă, după `SUBMISSION.md`

- [x] Profesorul suprascrie nota unei echipe, cu motiv și istoric (D-042)

## Din revizia de securitate (3 dec.)

- [x] Un cont de profesor sau admin invitat nu mai poate fi preluat printr-o înscriere cu adresa lui (D-034, D-035)
- [x] NestJS 11.2.12, cu multer 2.5.0 (vulnerabilitate gravă reparată), tot pe NestJS 11 (D-008)
- [x] Headere de securitate pe fiecare răspuns: CSP, fără iframe, HSTS în producție, fără `X-Powered-By` (D-043)
- [x] O singură încărcare procesată o dată pe server și limita dezarhivată de 100 MB, ca serverul să nu rămână fără memorie (D-044, D-032)
- [ ] Studentul neconfirmat: cineva îi poate alege parola înainte de confirmare (Q-015)
- [ ] nodemailer 10, pentru vulnerabilitățile cunoscute din nodemailer 8 (schimbare majoră)

## Opțional

- [ ] Relația din schema Prisma pentru cheia compusă din `disputes`, ca Prisma să nu propună înlocuirea ei (Q-014)
- [ ] Tabelele de pe paginile profesorului (note, evaluatori, rezultate) ca blocuri pe telefon (PATTERN-010)

## S3: finalizare

- [ ] Pilot real: minim 8 predări, fiecare cu minim 2 evaluări; `PILOT.md`
- [x] Minim 3 modificări din feedback-ul colegilor, în `docs/agents/DECISIONS.md` (D-030, D-031, D-033)
  - [x] Verificarea securității parolelor: parole des folosite, repetate sau cu numele din adresă refuzate (D-030, Q-012)
  - [x] Protecție anti-spam la refresh repetat: 120 de cereri pe minut per cont sau IP, apoi 429 (D-031, Q-013)
  - [x] Limita de emailuri pe 15 minute în loc de o oră (D-033)
- [ ] Minim 8 decizii, minim 10 intrări în `AI_LOG.md`, `SUBMISSION.md` (44 de decizii; `AI_LOG.md` are 15 intrări (a 15-a de verificat); `SUBMISSION.md` scris; rămân pilotul și video-ul în el)
- [x] Minim 25 de commit-uri pe minim 8 zile diferite (pe 3 dec., pe `origin/main`: 224 de commit-uri, pe 11 zile)
- [ ] Video demo de 3–5 minute
