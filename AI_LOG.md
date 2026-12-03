# AI_LOG — folosirea AI în proiect

Unealta: Claude Code (Claude Opus 5.5), cu regulile din `AGENTS.md`: orice decizie tehnică e a mea, AI-ul propune și construiește doar ce am aprobat, cu testele scrise înainte de cod.

## 1. Setup și fundația (8 nov.)
- **Ce am cerut:** structura proiectului, regulile pentru AI și primul pas: autentificare și roluri.
- **Ce a făcut AI-ul:** setup-ul agentic (`AGENTS.md`, ledger-ul de decizii, `/plan` și `/build`), Docker Compose cu PostgreSQL, schema inițială, testele de login scrise înainte de cod, apoi login, sesiuni, roluri, CI.
- **Ce am decis eu:** NestJS pentru API, autentificarea cu parolă (Q-001, Q-007).
- **Verificare:** testele și CI-ul pe fiecare push.

## 2. Deploy și o eroare cu cheia Supabase (17 nov.)
- **Ce am cerut:** aplicația pe un URL public.
- **Ce a făcut AI-ul:** a propus Render + Supabase și a documentat variabilele (D-009). La încărcarea fișierelor în Supabase Storage, cheia secretă nouă (`sb_secret_`) era trimisă greșit; a corectat-o să meargă doar în antetul `apikey`.
- **Ce am decis eu:** Render și Supabase, în Frankfurt; job-ul de keep-alive din cron-job.org, pe contul meu.
- **Verificare:** aplicația live și încărcarea unui fișier.

## 3. Limita de login, retrasă și refăcută (19 nov.)
- **Ce am cerut:** limitarea încercărilor de autentificare (D-017).
- **Ce s-a întâmplat:** limita a fost construită, dar în spatele Cloudflare și Render aplicația nu citea corect IP-ul vizitatorului, deci limita ar fi lovit toți utilizatorii deodată. AI-ul a retras-o (`revert`), a pus un log temporar fără adrese IP ca să vadă cum ajung cererile, apoi a refăcut-o cu `trust proxy = 3` (D-018).
- **Ce am decis eu:** să retragem limita până la citirea corectă a IP-ului; valoarea finală.
- **Verificare:** testele limitei și log-ul temporar pe aplicația live.

## 4. Designul refăcut (22 nov.)
- **Ce s-a întâmplat:** primul design nu mi-a plăcut. Am ales ca referință smartportal.ulbsibiu.ro, fără brandingul universității (D-019).
- **Ce a făcut AI-ul:** un style tile și mock-uri, apoi a aplicat noul design pe toate ecranele.
- **Ce am decis eu:** referința, tema întunecată implicită, logo-ul „ochi închis”, fără logo-ul universității.
- **Verificare:** capturi light și dark pentru fiecare ecran.

## 5. Emailuri și portul blocat (22 nov.)
- **Ce am cerut:** înscriere cu email confirmat și „Am uitat parola” (D-020).
- **Ce s-a întâmplat:** planul gratuit Render blochează porturile SMTP obișnuite. AI-ul a mutat trimiterea pe portul 2525 și a făcut ca o trimitere eșuată să răspundă 503 cu un mesaj în română, după câteva secunde, în loc să aștepte la nesfârșit.
- **Ce am decis eu:** Brevo ca serviciu de email; IP-urile Render autorizate în Brevo.
- **Verificare:** test pentru 503; un email real primit.

## 6. Alocarea evaluatorilor (24 nov.)
- **Ce am cerut:** alocarea cu toate constrângerile din brief, plus retrageri și sosiri târzii (D-022).
- **Ce a făcut AI-ul:** testele întâi (k evaluări per predare, maxim k+1 per evaluator, fără propria echipă, retragerea cu realocare minimală), apoi algoritmul ca funcții pure și job-ul pg-boss care rulează în fiecare minut.
- **Ce am decis eu:** fără runde (Q-010); studenții din echipe neevaluate apar doar ca evaluatori (Q-011).
- **Verificare:** testele de alocare, inclusiv retragerea după alocare.

## 7. Calibrare, fiabilitate și nota de evaluator (25 nov.)
- **Ce am cerut:** agregarea notelor ponderată cu fiabilitatea, explicată pe pagina de rezultate.
- **Ce a făcut AI-ul:** a propus variante de calcul; a construit funcția pură de agregare cu teste pe note construite manual, pagina de rezultate (D-026), contestațiile (D-027) și nota de evaluator (D-028).
- **Ce am decis eu (Q-005):** profesorul alege ce calibrează, calibrarea lui contează cu 1, scara 1–10, pragul minim 0,2 și semnalarea sub 0,6; nota de evaluator 70% acuratețe, 30% calitatea feedback-ului.
- **Verificare:** testele funcției pure și ale rutelor.

## 8. Modificări după feedback-ul colegilor (26 nov.)
- **Ce am cerut:** trei schimbări din ce au spus colegii.
- **Ce a făcut AI-ul:** verificarea parolelor (D-030), limita de 120 de cereri pe minut (D-031), limita de emailuri pe 15 minute (D-033), fiecare cu teste.
- **Ce am decis eu:** ce înseamnă concret fiecare cerere (Q-012, Q-013) și valorile.
- **Verificare:** testele noi.

## 9. Mai multe tipuri de fișiere și code review (26–30 nov.)
- **Ce am cerut:** PPTX, ODT, ODP și ZIP curățate de metadate, și o predare cu link, fișier sau amândouă (D-032).
- **Ce a făcut AI-ul:** curățarea pe fiecare format; un code review care a găsit probleme reale (limita de dezarhivare, nume cu backslash în ZIP, părți Office cu referințe rămase), pe care le-a corectat.
- **Ce am decis eu:** formatele acceptate și ce se respinge (RAR, 7z, imagini).
- **Verificare:** testele de curățare; fișierele deschise fără eroare de reparare.

## 10. Lintul Supabase: RLS și indexuri (2 dec.)
- **Ce am cerut:** rezolvarea problemelor raportate de Supabase.
- **Ce a făcut AI-ul:** a explicat că tabelele erau citibile prin API-ul de date Supabase cu cheia publică; a activat RLS fără politici pe toate tabelele (D-036) și a pus indexuri pe toate cheile străine, fiecare cu un test care prinde un tabel sau o cheie nouă uitată.
- **Ce am decis eu:** am verificat în Supabase că tabelele sunt ale rolului `postgres` înainte de push; am acceptat avertizările rămase pentru `pgboss`.
- **Verificare:** lintul Supabase rulat din nou după deploy.

## 11. Comutatorul română / engleză (2 dec.)
- **Ce am cerut:** schimbarea limbii între română și engleză.
- **Ce a făcut AI-ul:** m-a întrebat ce se traduce, unde se ține minte limba și cum se construiește; a desenat comutatorul pentru confirmare; a împărțit munca între doi builderi (server și interfață), apoi a verificat capturi pentru fiecare ecran în engleză.
- **Ce am decis eu:** interfața și mesajele serverului, nu emailurile; alegerea în browser; dicționar propriu fără bibliotecă (D-037). După ce am văzut-o, am cerut comutatorul sus pe telefon și tabelele ca blocuri pe ecran îngust.
- **Verificare:** 267 de teste; capturi RO și EN, light și dark.

## 12. Schimbările după interviul cu profesorul (2 dec.)
- **Ce am cerut:** răspuns la cele trei neliniști ale profesorului (`INTERVIEW.md`).
- **Ce a făcut AI-ul:** a găsit că aplicația promitea că numele dispare din fișiere, deși ștergea doar proprietățile; a propus variante și a construit ce am ales (D-038, D-039, D-040).
- **Ce am decis eu:** avertisment, nu refuz, la nume găsit; excluderea unei evaluări cu nota 1 la evaluator; pragul de jumătate de scală; pagina separată „De evaluat”. Am oprit construcția la jumătate și am reluat-o după ce am cerut să se noteze stadiul în `TODO.md`.
- **Verificare:** 297 de teste; capturi pentru ecranele schimbate; aplicația live după deploy.

## 13. Nota finală și evaluarea exclusă (2 dec.)
- **Ce am cerut:** nota de evaluator să conteze în nota studentului, cum a spus profesorul la interviu (10%, Q-003), și reguli clare pentru evaluarea exclusă.
- **Ce a făcut AI-ul:** a desenat întâi ecranele schimbate, apoi testele, apoi codul: procentul ales de profesor pe pagina temei și nota finală ca funcție pură, calculată la citire și nesalvată (D-041); evaluarea exclusă numărată separat la „Evaluări primite” și în coloana „Excluse” din `note.csv`, fără contestații noi și fără notă pentru feedback, cu triggerele din baza de date care le refuză (D-039).
- **Ce am decis eu:** procentul îl alege profesorul, între 0 și 50, implicit 0, modificabil oricând; nota finală o vede doar studentul, după termenul de contestații, nu profesorul și nici CSV-ul (D-014); am respins un 10% fix. Am aprobat coloana „Excluse” în `note.csv`.
- **Verificare:** 304 teste; capturi pentru ecranele schimbate, light și dark.

## 14. Profesorul suprascrie nota (3 dec.)
- **Ce am cerut:** suprascrierea notei de către profesor, pe care fișa o cere și pe care `SUBMISSION.md` o trecea ca lipsă.
- **Ce a făcut AI-ul:** m-a întrebat ce se suprascrie, cine vede motivul, când se poate și ce se întâmplă cu contestațiile; a scris planul și D-042, apoi testele, un tabel în care rândurile doar se adaugă și triggerele care impun regulile în baza de date, mock-urile și interfața. A observat că două teste existente s-ar fi stricat și a ales o formă a răspunsului care le păstrează, cerându-mi confirmarea.
- **Ce am decis eu:** se suprascrie nota echipei, după termenul de evaluare, cu motiv pe care echipa îl vede; nota se poate schimba sau anula, iar istoricul îl văd profesorul și echipa; contestațiile continuă; nota profesorului intră în `note.csv` și în nota finală. Am confirmat mock-urile înainte de cod.
- **Verificare:** 315 teste; formularul încercat în aplicație; capturi light, dark, pe telefon și în engleză; ruta nouă verificată pe aplicația live după deploy.

## 15. Revizia de securitate (3 dec.)
- **Ce am cerut:** să caute vulnerabilități în aplicația web și în baza de date, apoi să le repare pe cele găsite.
- **Ce a făcut AI-ul:** a citit codul API-ului, a verificat headerele site-ului live și a rulat `npm audit`. A găsit că o înscriere cu adresa unui profesor sau admin invitat îi înlocuia parola, pe care linkul de confirmare o activa apoi; că multer avea o vulnerabilitate gravă; că lipseau headerele de securitate; și că încărcările simultane puteau umple memoria serverului. A măsurat memoria: ~165 MB fără încărcări, iar curățarea unui singur ZIP de 200 MB dezarhivat adăuga ~300 MB, din 512 MB pe planul gratuit Render. Pentru fiecare a scris un plan, testele, care picau întâi, apoi codul (D-043, D-044).
- **Ce am decis eu:** am aprobat cele trei planuri și deciziile D-043 și D-044; am ales limita dezarhivată de 100 MB în loc de 200 MB (D-032); am lăsat deschise studentul neconfirmat (Q-015) și trecerea la nodemailer 10; am activat Docker în WSL ca testele să poată rula; am dat acordul pentru fiecare push.
- **Verificare:** 327 de teste; paginile principale deschise în Chromium fără erori CSP; trei încărcări simultane procesate pe rând pe serverul local, cu memoria maximă ~420 MB; headerele verificate pe aplicația live după deploy.
