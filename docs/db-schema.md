# Schema bazei de date

Sursa este [api/prisma/schema.prisma](../api/prisma/schema.prisma). Migrările versionate sunt în [api/prisma/migrations](../api/prisma/migrations).

```mermaid
erDiagram
    users ||--o{ assignments : "creează"
    users ||--o{ rubrics : "creează"
    rubrics ||--o{ assignments : "trimisă ca"
    users ||--o{ classes : "creează"
    classes ||--o{ assignments : "primește"
    classes ||--o{ teams : "are"
    assignments ||--o{ assignment_teams : "alege"
    teams ||--o{ assignment_teams : "aleasă în"
    assignments ||--o{ submissions : "primește"
    rubrics ||--o{ rubric_criteria : "are"
    rubric_criteria ||--o{ criterion_levels : "are"
    teams ||--o{ team_members : "are"
    users ||--o{ team_members : "este în"
    teams ||--o{ submissions : "predă"
    submissions ||--o{ reviews : "primește"
    users ||--o{ reviews : "evaluează"
    users ||--o{ notifications : "primește"
    assignments ||--o{ notifications : "despre"
    reviews ||--o{ review_scores : "conține"
    rubric_criteria ||--o{ review_scores : "notat prin"
    criterion_levels ||--o{ review_scores : "ales în"
    reviews ||--o{ disputes : "contestată prin"
    rubric_criteria ||--o{ disputes : "pe criteriul"
    disputes ||--o{ notifications : "anunțată prin"
    users ||--o{ disputes : "depune sau decide"
    reviews ||--o| review_ratings : "notată prin"
    users ||--o{ review_ratings : "notează"
    users ||--o{ reviews : "exclude"
    submissions ||--o{ grade_overrides : "notă suprascrisă prin"
    users ||--o{ grade_overrides : "suprascrie"
    assignments ||--o{ assignment_withdrawals : "are"
    users ||--o{ assignment_withdrawals : "se retrage prin"

    users {
        uuid id PK
        text email UK
        text password_hash
        text full_name
        enum role
    }
    assignments {
        uuid id PK
        text title
        int k
        timestamptz submission_deadline
        timestamptz review_deadline
        timestamptz dispute_deadline
        uuid rubric_id FK
        uuid class_id FK
        enum rubric_applies_to
        uuid created_by_id FK
        timestamptz allocated_at
    }
    classes {
        uuid id PK
        text name
        uuid created_by_id FK
    }
    assignment_teams {
        uuid assignment_id PK
        uuid team_id PK
        uuid class_id FK
    }
    rubrics {
        uuid id PK
        text title
        uuid created_by_id FK
        timestamptz locked_at
        timestamptz archived_at
    }
    rubric_criteria {
        uuid id PK
        uuid rubric_id FK
        text title
        int weight
        int position
    }
    criterion_levels {
        uuid id PK
        uuid criterion_id FK
        int score
        text descriptor
    }
    teams {
        uuid id PK
        uuid class_id FK
        text name
        text member_names
        text join_code UK
    }
    team_members {
        uuid team_id PK
        uuid user_id PK
        uuid class_id FK
    }
    submissions {
        uuid id PK
        uuid assignment_id FK
        uuid team_id FK
        text link
        text description
        text file_key
        text file_type
        jsonb name_warning
    }
    reviews {
        uuid id PK
        uuid submission_id FK
        uuid reviewer_id FK
        bool is_calibration
        enum status
        timestamptz excluded_at
        uuid excluded_by_id FK
        text exclusion_reason
    }
    review_scores {
        uuid review_id PK
        uuid criterion_id PK
        uuid level_id FK
        text feedback
    }
    notifications {
        uuid id PK
        uuid user_id FK
        uuid assignment_id FK
        enum kind
        timestamptz read_at
        timestamptz emailed_at
        uuid dispute_id FK
    }
    disputes {
        uuid id PK
        uuid review_id FK
        uuid criterion_id FK
        uuid author_id FK
        text argument
        enum status
        uuid new_level_id FK
        text decision
        uuid decided_by_id FK
        timestamptz decided_at
    }
    review_ratings {
        uuid review_id PK
        smallint rating
        uuid rated_by_id FK
        timestamptz rated_at
    }
    grade_overrides {
        uuid id PK
        uuid submission_id FK
        decimal grade
        text reason
        uuid set_by_id FK
        timestamptz created_at
    }
    session {
        varchar sid PK
        json sess
        timestamp expire
    }
    login_failures {
        uuid id PK
        text email
        text ip
        timestamptz created_at
    }
```

Tabela `session` aparține bibliotecii `connect-pg-simple` și nu are relații cu celelalte tabele.

Tabela `login_failures` ține autentificările eșuate din ultimele 15 minute, pentru limita de încercări (D-017). Nu are relație cu `users`, ca un email inexistent să fie numărat la fel. Rândurile mai vechi de 15 minute se șterg la fiecare eșec nou.

## Reguli impuse de baza de date

| Regulă | Constrângere |
|---|---|
| Un email aparține unui singur cont | `users.email` unic |
| Un evaluator evaluează o predare o singură dată | `reviews (submission_id, reviewer_id)` unic |
| Un student este într-o singură echipă per clasă | `team_members (class_id, user_id)` unic |
| Membrul și echipa aparțin aceleiași clase | cheie străină compusă pe `teams (id, class_id)` |
| O echipă aleasă pentru o temă este din clasa temei | chei străine compuse pe `assignments (id, class_id)` și `teams (id, class_id)` |
| Codul unei echipe este unic | `teams.join_code` unic |
| O echipă are o singură predare per temă | `submissions (assignment_id, team_id)` unic |
| Fișierul unei predări este PDF, DOCX, PPTX, ODT, ODP sau ZIP (D-032) | `CHECK file_type IN ('pdf', 'docx', 'pptx', 'odt', 'odp', 'zip')` |
| O predare are link, fișier sau amândouă, niciodată nimic (D-032) | `CHECK link IS NOT NULL OR file_key IS NOT NULL` |
| Fișierul are și cheia, și tipul, sau niciuna | `CHECK (file_key IS NULL) = (file_type IS NULL)` |
| Un token din email este salvat doar ca hash și este unic | `email_tokens.token_hash` unic (SHA-256) |
| Fiecare temă are un cod de înscriere unic, generat de baza de date | `assignments.join_code` unic, implicit `gen_random_uuid()` |
| Un evaluator intră o singură dată într-o temă | cheie primară `assignment_reviewers (assignment_id, user_id)` |
| O clasă cu teme trimise nu se șterge | cheie străină `ON DELETE RESTRICT` din `assignments` |
| Nimeni nu evaluează predarea propriei echipe (D-022) | trigger `reviews_guard_own_team` |
| Un student se retrage o singură dată dintr-o temă (D-022) | cheie primară `assignment_withdrawals (assignment_id, user_id)` |
| O singură notificare per student, temă și eveniment (D-024) | `notifications (user_id, assignment_id, kind)` unic |
| Un criteriu are un singur scor per evaluare | cheie primară `review_scores (review_id, criterion_id)` |
| Feedback de cel puțin 20 de caractere, fără spațiile de la capete (D-023) | `CHECK review_scores_feedback_length` |
| Nivelul ales aparține criteriului notat (D-023) | cheie străină `review_scores (level_id, criterion_id)` → `criterion_levels (id, criterion_id)` |
| Criteriul notat e din grila temei, iar o evaluare trimisă nu primește scoruri noi (D-023) | trigger `review_scores_guard` |
| O evaluare devine `SUBMITTED` doar cu toate criteriile notate și apoi nu se mai schimbă (D-023) | trigger `reviews_guard_update` |
| Doar profesorul care a creat tema scrie evaluări de calibrare, și doar pe acestea (D-025) | trigger `reviews_guard_calibration` |
| O singură contestație per evaluare și criteriu (D-027) | `disputes (review_id, criterion_id)` unic |
| Argument de cel puțin 20 de caractere; decizie de cel puțin 20 de caractere și nivel nou doar la admitere (D-027) | `CHECK disputes_argument_length`, `CHECK disputes_decision_state` |
| Nivelul nou aparține criteriului contestat (D-027) | cheie străină `disputes (new_level_id, criterion_id)` → `criterion_levels (id, criterion_id)` |
| Contestă doar un membru al echipei evaluate, pe o evaluare trimisă; hotărăște doar profesorul temei, o singură dată (D-027) | trigger `disputes_guard` |
| O notificare per student, temă și eveniment, sau per student și contestație (D-024, D-027) | indexuri unice parțiale pe `notifications` |
| Calitatea feedback-ului se notează de la 1 la 5 (D-028) | `CHECK review_ratings_rating_range` |
| Se notează doar o evaluare trimisă care nu e de calibrare, doar de profesorul temei (D-028) | trigger `review_ratings_guard` |
| O excludere are data, profesorul și un motiv de cel puțin 20 de caractere fără spațiile de la capete, toate sau niciuna (D-039) | `CHECK reviews_exclusion_reason_length` |
| Se exclude doar o evaluare trimisă care nu e de calibrare, doar de profesorul temei, o singură dată, și apoi nu se mai schimbă sau șterge (D-039); `reviews_guard_update` lasă pe o evaluare trimisă doar aceste trei coloane să se schimbe | trigger `reviews_guard_exclusion` |
| Data API din Supabase nu citește nimic din `public` (D-036) | RLS activ pe fiecare tabel, fără politici; aplicația se conectează ca proprietarul tabelelor |
| Funcțiile noastre caută tabelele doar în `public` (D-036) | `SET search_path = public` pe fiecare funcție |
| O căutare după o cheie străină citește doar rândurile potrivite | un index care începe cu coloanele fiecărei chei străine (`@@index` în schema Prisma); `review_scores (criterion_id, level_id)` și `disputes (criterion_id, new_level_id)` acoperă câte două chei |
| Procentul notei de evaluator în nota finală e între 0 și 50 (D-041) | `CHECK assignments_reviewer_weight_range` |
| O evaluare exclusă nu mai primește contestații noi sau notă pentru feedback (D-039) | triggerele `disputes_guard_excluded` și `review_ratings_guard_excluded` |
| Nota suprascrisă e între 1 și 10, cu 2 zecimale, iar motivul are cel puțin 20 de caractere fără spațiile de la capete (D-042) | `DECIMAL(4,2)`, `CHECK grade_overrides_grade_range`, `CHECK grade_overrides_reason_length` |
| Doar profesorul temei suprascrie, doar după termenul de evaluare, și anulează doar o notă suprascrisă activă; cererile pentru aceeași echipă trec una după alta (D-042) | trigger `grade_overrides_guard_insert`, care blochează rândul predării |
| Un rând din `grade_overrides` nu se mai schimbă; ștergerea predării îi șterge rândurile (D-042) | trigger `grade_overrides_guard_update`, `ON DELETE CASCADE` |
| `k` este cel puțin 1 | `CHECK` în migrare |
| Termenele sunt în ordine: predare, evaluare, contestații | `CHECK` în migrare |
| Ponderea unui criteriu este pozitivă | `CHECK` în migrare |
| O grilă are cel mult 100 de criterii | `rubric_criteria (rubric_id, position)` unic și `CHECK position BETWEEN 1 AND 100` |
| Trimiterea către o clasă blochează grila (D-013) | trigger `assignments_lock_rubric` setează `rubrics.locked_at` |
| Primul scor salvat blochează grila, ca plasă de siguranță | trigger `review_scores_lock_rubric` |
| Criteriile și nivelurile unei grile blocate nu se schimbă | triggerele `rubric_criteria_guard_locked` și `criterion_levels_guard_locked` |
| O grilă blocată nu se deblochează | trigger `rubrics_guard_update` |
| O grilă trimisă nu se șterge | chei străine `ON DELETE RESTRICT` din `assignments` și `review_scores` |
| Arhivarea e permisă la 2 zile după ultimul termen de evaluare al temelor care folosesc grila | trigger `rubrics_guard_update`; `archived_at` primește ora serverului |
| O grilă arhivată nu poate fi trimisă | trigger `assignments_guard_archived_rubric` |

## Ce echipe sunt evaluate (D-011, D-013)

Regula este în [api/src/assignments/assignment-scope.ts](../api/src/assignments/assignment-scope.ts):

1. Dacă tema are `rubric_applies_to = ALL`, sunt evaluate toate echipele clasei.
2. Dacă are `SELECTED`, sunt evaluate doar echipele din `assignment_teams`.
3. O echipă lăsată pe dinafară nu intră în alocare. Membrii ei pot evalua în continuare.

Pentru altă grilă la alte echipe, profesorul trimite încă o grilă aceleiași clase, cu alte echipe alese.

## Numele găsite în fișierul predat (D-038)

`submissions.name_warning` (JSONB, opțional) ține numele de familie ale membrilor echipei găsite în textul fișierului curățat, și unde: `[{ "surname": "Popescu", "page": 2 }]` pentru un PDF, `{ "file": "proiect/README.md" }` pentru un fișier din ZIP, doar `surname` pentru un document întreg. `NULL` când nu s-a găsit niciunul. Se scrie la fiecare predare cu un fișier nou; o înlocuire fără fișier nou îl păstrează. Ajunge doar la echipă, în `GET /api/my/assignments` și în răspunsul predării. Căutarea e în [api/src/submissions/find-names.ts](../api/src/submissions/find-names.ts), textul în [file-text.ts](../api/src/submissions/file-text.ts).

## Alocarea (D-022)

Regulile sunt funcții pure în [api/src/allocation/allocate.ts](../api/src/allocation/allocate.ts); [allocation.service.ts](../api/src/allocation/allocation.service.ts) le aplică într-o tranzacție care blochează rândul temei (`SELECT ... FOR UPDATE`).

1. Un job pg-boss (D-021) rulează în fiecare minut și alocă temele cu termenul de predare trecut și `allocated_at` gol, apoi setează `allocated_at`.
2. Evaluatorii sunt membrii echipelor clasei și cei din `assignment_reviewers`, fără cei din `assignment_withdrawals`.
3. O evaluare `ALLOCATED` (încă netrimisă) se poate muta; una `SUBMITTED` rămâne.

## Notificările (D-024)

Același job pg-boss, după alocare, înregistrează notificările datorate și apoi trimite pe email cel mult 50 pe rulare, pe cele cu `emailed_at` gol. Un email eșuat rămâne cu `emailed_at` gol și se reîncearcă la rularea următoare. Textul se construiește la afișare, din temă și din evaluările studentului, deci nu e stocat.

| `kind` | Când | Cui |
|---|---|---|
| `REVIEWS_ALLOCATED` | după alocare, cât timp termenul de evaluare nu a trecut | fiecărui evaluator, o dată |
| `REVIEW_REMINDER` | în ultimele 24 de ore dinaintea termenului de evaluare | evaluatorilor cu evaluări netrimise, care nu s-au retras |
| `SUBMISSION_REMINDER` | în ultimele 24 de ore dinaintea termenului de predare | membrilor echipelor evaluate fără predare |

Doar conturile confirmate primesc notificări.

## Nota suprascrisă de profesor (D-042)

`grade_overrides` are un rând pentru fiecare notă pusă de profesor pe o predare (`grade`) și pentru fiecare anulare (`grade` `NULL`), cu motivul și data. Rândurile doar se adaugă; ultimul rând al predării decide: cu o notă, ea e nota care contează, altfel contează nota calculată (D-025). Toate rândurile sunt istoricul pe care îl văd profesorul și echipa; `set_by_id` nu ajunge la echipă.
