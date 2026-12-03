# SUBMISSION — P12 · Peer review double-blind pentru proiecte

- **Student:** Dogaru Radu-Nicolae
- **Aplicația live:** https://peer-review-double-blind-pentru-proiecte.onrender.com
- **Repo:** https://github.com/RaduToolatenow/Peer-review-double-blind-pentru-proiecte
- **Video demo:** de completat
- **Rulare locală:** [README.md](README.md#rulare-locală)

## Input uman

| Cerință | Unde | Stare |
|---|---|---|
| Interviul cu un cadru didactic | [INTERVIEW.md](INTERVIEW.md) | făcut pe 2 dec.; a dus la D-038, D-039, D-040, D-041 |
| Pilot real: minim 8 predări, fiecare cu minim 2 evaluări, pe live | `PILOT.md` | de completat (Q-002, Q-004) |
| Feedback-ul colegilor: minim 3 modificări în `DECISIONS.md` | D-030, D-031, D-033 | făcut |
| `AI_LOG.md` cu minim 10 intrări | [AI_LOG.md](AI_LOG.md) | 15 intrări |
| Minim 8 decizii | [docs/agents/DECISIONS.md](docs/agents/DECISIONS.md) | 44 de decizii |
| Minim 25 de commit-uri pe minim 8 zile | istoria git | peste 200 de commit-uri, pe 11 zile |

## Variabilele personale

| Variabilă | Valoare |
|---|---|
| Grila din pilot și k | de completat după stabilirea cu colegii (Q-004) |
| Metoda de agregare | pentru fiecare criteriu, media nivelurilor ponderată cu fiabilitatea evaluatorilor (profesorul contează cu 1), adusă între 0 și 1; apoi media cu ponderile criteriilor; nota = 1 + 9 × rezultatul, cu 2 zecimale (D-025) |
| Metoda de calcul al fiabilității | abaterea medie, ponderată cu criteriile, față de nivelul profesorului pe o predare calibrată, altfel față de mediana celorlalți evaluatori, împărțită la întinderea scalei; fiabilitatea = max(0,2, 1 − abaterea); semnalat sub 0,6 (D-025) |
| Ce ar face cadrul didactic să folosească rezultatele | seriozitatea la proiecte și la evaluări; ar folosi nota ca notă parțială și ar puncta evaluarea corectă cu 10% ([INTERVIEW.md](INTERVIEW.md)); procentul îl alege profesorul în aplicație (D-041) |

## Definition of Done

| Criteriu | Dovadă |
|---|---|
| Pilotul a rulat pe live, minim 8 predări × minim 2 evaluări | de completat în `PILOT.md` |
| Alocarea respectă toate constrângerile, inclusiv la retragere | [api/test/allocate.spec.ts](api/test/allocate.spec.ts): k evaluatori diferiți, fără propria echipă, încărcare maxim k+1, 200 de cazuri aleatoare, retragere și două retrageri succesive, sosiri târzii; [api/test/allocation-api.spec.ts](api/test/allocation-api.spec.ts) (D-022) |
| Fișierele descărcate nu conțin autorul în metadate | [api/test/clean-files.spec.ts](api/test/clean-files.spec.ts) pentru PDF, DOCX, PPTX, ODT, ODP și ZIP (D-032) |
| Pagina de rezultate explică nota | meniul „Rezultate”; [api/test/results-api.spec.ts](api/test/results-api.spec.ts) (D-026) |
| Minim 3 modificări din feedback-ul colegilor | D-030 (parole), D-031 (limită de cereri), D-033 (limită de emailuri pe 15 minute) |

## Cerințele funcționale

| Cerință | Decizii |
|---|---|
| Temă cu grilă (criterii, niveluri cu descriptori, ponderi) și termene | D-011, D-013 |
| Predare cu link și/sau fișier; alocare automată după termen | D-032, D-022 |
| Evaluare double-blind, feedback obligatoriu per criteriu | D-014, D-023, D-040 |
| Calibrare; evaluatorii care deviază sunt semnalați și ponderați mai puțin | D-025 |
| Agregare documentată; profesorul vede dispersia și poate suprascrie | D-025, D-026; profesorul exclude o evaluare cu motiv și vede unde evaluatorii nu se înțeleg (D-039); după termenul de evaluare suprascrie nota echipei, cu motiv și istoric pe care echipa le vede (D-042) |
| Contestații cu argument, decise de profesor, cu istoric | D-027 |
| Nota de evaluator | D-028; nota finală cu procentul ales de profesor (D-041) |
| Export CSV; roluri student, profesor, admin | D-029, D-015, D-034, D-035 |
| Twist: k evaluări per predare (k ales de profesor la trimiterea grilei), maxim k+1 per evaluator, fără auto-evaluare și fără aceeași echipă, sosiri târzii și retrageri | D-013, D-022 |
| Twist: fără aceeași pereche de două ori în mai multe runde | nu există runde: o temă e o rundă, iar un evaluator evaluează o predare o singură dată (Q-010) |
| Twist: algoritmul și ponderile explicate pe pagina rezultatelor | D-026 |
| Termene aplicate pe server; job care închide fazele și trimite notificări | D-021, D-024 |
| Agregarea ca funcție pură, testată pe note construite manual | [api/src/grades/grade.ts](api/src/grades/grade.ts), [api/test/grade.spec.ts](api/test/grade.spec.ts) |

## Răspunsuri la întrebările de la susținere

**Cum aloci evaluatorii când 2 studenți se retrag după alocare?** Fiecare retragere e tratată pe rând. Evaluările încă neîncepute ale celui retras trec, una câte una, la evaluatorul eligibil cu cea mai mică încărcare (nu din echipa predării, nu deja alocat pe ea). O evaluare pentru care nu mai e nimeni eligibil se scoate, fără înlocuitor. Evaluările deja trimise și predarea echipei lui rămân. Nimic altceva nu se mută. Testul „keeps every rule after two withdrawals one after the other” verifică exact cazul (D-022).

**Cum calculezi fiabilitatea și ce se întâmplă cu un evaluator care dă tuturor 10?** Fiabilitatea vine din abaterea față de calibrarea profesorului, unde există, și față de mediana celorlalți evaluatori în rest (D-025). Un evaluator care dă tuturor nivelul maxim se abate de la referință, deci are fiabilitate mică (până la minimul 0,2), e semnalat sub 0,6 și nota lui contează mai puțin în media ponderată. Primește și o notă de evaluator mică (testul „gives 10 to a reviewer who matches the reference and a low grade to one who gives every top level”, D-028). Profesorul poate exclude evaluarea, cu motiv (D-039).

**Pe unde s-ar putea sparge anonimatul?**
- Ce e acoperit: nicio pagină și nicio rută nu arată cine a evaluat, nici profesorului (D-014); evaluatorul nu vede echipa (D-023); fișierele sunt curățate de autori și servite prin server cu un nume generic (D-032); evaluatorii apar ca numere și în CSV (D-029); RLS pe toate tabelele, ca API-ul de date Supabase să nu citească nimic (D-036).
- Ce rămâne: numele scris în textul fișierului, pe copertă sau în cod (echipa e avertizată când apare numele de familie al unui membru, dar predarea nu e refuzată, D-038); numele în link, de exemplu contul GitHub (studentul e avertizat, D-032); un link spre un site al echipei, din care echipa poate vedea IP-ul și ora la care fiecare evaluator îl deschide; o arhivă ZIP din interiorul altei arhive ZIP, care nu e curățată (D-032); stilul de scriere și subiectul proiectului, pe care aplicația nu le poate ascunde.

## Verificare

- 327 teste automate (`npm test`), rulate în CI la fiecare push, împreună cu build-ul și lintul ledger-ului ([.github/workflows/ci.yml](.github/workflows/ci.yml)).
- Capturi de ecran light și dark pentru fiecare ecran, în [docs/design/screens/](docs/design/screens/).

## Ce nu e făcut sau e diferit de fișă

- Pilotul real și `PILOT.md` (Q-002, Q-004).
- Video demo.
- Fișa cere ca agregarea să fie testată „inclusiv cu un evaluator toți 10”. Testele acoperă bucățile separat: fiabilitatea scade pentru cine se abate de la referință, media o ponderează, iar nota de evaluator e mică pentru cine dă tuturor nivelul maxim. Nu există un singur test care să urmărească un evaluator „toți 10” de la fiabilitate până la nota predării.
- Fișa cere „excluderea outlier-ilor” în agregare. Aplicația nu îi exclude automat: îi ponderează mai puțin prin fiabilitate (D-025), iar profesorul îi exclude manual, cu motiv (D-039).
