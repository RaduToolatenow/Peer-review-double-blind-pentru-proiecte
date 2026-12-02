# Patterns — Peer-review-double-blind-pentru-proiecte

<!-- graffino-agentic:begin v1 -->
> How we build things here. Copy only `approved` entries. `candidate` = seen once or
> not yet confirmed; agents add these freely. Promotion needs the user's OK.
<!-- graffino-agentic:end -->

## Index
- PATTERN-001 · Protect a route with SessionGuard and Roles · approved
- PATTERN-002 · Rules in the database, 409 from the API · approved
- PATTERN-003 · Page data with useLoad and Loaded · approved
- PATTERN-004 · Lock the assignment row before changing its allocation · approved
- PATTERN-005 · Show reviewers only as numbers in the order of their ids · approved
- PATTERN-006 · Address a review by its number on the results page, never by id · candidate
- PATTERN-007 · Read, then update or create, when a CHECK spans columns the update keeps · candidate
- PATTERN-008 · A migration that creates a table or function also closes it to the Data API · approved
- PATTERN-009 · Every text through the dictionaries, never written in place · approved
- PATTERN-010 · A table that must fit a phone stacks its rows · candidate
- PATTERN-011 · Every foreign key gets an index that starts with its columns · candidate

---

## PATTERN-001 · Protect a route with SessionGuard and Roles
- **Status:** approved
- **Use when:** A route needs a signed-in user or a specific role.
- **How:** Add `@UseGuards(SessionGuard)`, and `@Roles(...)` when only some roles may call it.
- **Example:** api/src/users/users.controller.ts
- **Why:** The check runs on the server and reads the current role from the database.
- **Source:** code · confidence high
- **Confirmed:** 2026-11-30

## PATTERN-002 · Rules in the database, 409 from the API
- **Status:** approved
- **Use when:** A rule must hold whatever route or script writes the data, such as a locked rubric.
- **How:** Enforce it with a CHECK, a foreign key or a trigger in the migration SQL that raises a recognisable message. In the service, catch the error with a helper from `api/src/prisma/db-errors.ts` and answer 409 with a message key from `api/src/i18n/messages.ts` (D-037). Do not repeat the rule in TypeScript.
- **Example:** api/prisma/migrations/20261117120000_reusable_rubrics/migration.sql, api/src/rubrics/rubrics.service.ts
- **Why:** One copy of the rule, which no future route can bypass.
- **Source:** code · confidence high
- **Confirmed:** 2026-12-02

## PATTERN-003 · Page data with useLoad and Loaded
- **Status:** approved
- **Use when:** A page loads data from the API.
- **How:** `const state = useLoad(() => api.x(id), [id])`, then `<Loaded state={state}>{(data) => ...}</Loaded>`, which shows loading and the server's error message. Actions keep their own error state and call `state.reload()`.
- **Example:** web/src/pages/ClassesPage.tsx
- **Why:** Every page covers the loading and error states the same way.
- **Source:** code · confidence high
- **Confirmed:** 2026-11-30

## PATTERN-004 · Lock the assignment row before changing its allocation
- **Status:** approved
- **Use when:** A route or job reads an assignment's reviews and writes new ones from what it read, such as allocation, withdrawal or a late join.
- **How:** Inside `this.prisma.$transaction(async (tx) => ...)`, first run `SELECT 1 FROM "assignments" WHERE "id" = $1 FOR UPDATE`, then read the state and write. Keep the rules themselves in pure functions that take a random number generator.
- **Example:** api/src/allocation/allocation.service.ts (`lock`, `loadState`, `apply`), api/src/allocation/allocate.ts
- **Why:** Two changes to one assignment at the same time would read the same loads and break the k and k+1 rules; the lock makes them run one after the other.
- **Source:** code · confidence medium
- **Confirmed:** 2026-11-30

## PATTERN-005 · Show reviewers only as numbers in the order of their ids
- **Status:** approved
- **Use when:** A response lists reviewers or reviews to someone who must not learn who they are (D-014).
- **How:** Sort by the reviewer's or review's random UUID and return `number: index + 1`, never the id or email. Nothing in the order depends on the team, the time or the email.
- **Example:** api/src/grades/grades.service.ts (`reviewers`), api/src/reviews/reviews.service.ts (`number`)
- **Why:** A random id order says nothing about the person, and the number stays stable between loads.
- **Source:** code · confidence medium
- **Confirmed:** 2026-11-25

## PATTERN-006 · Address a review by its number on the results page, never by id
- **Status:** candidate
- **Use when:** A route acts on one review of a team's submission for someone who sees reviewers only as numbers (D-014), such as a dispute or the professor's feedback rating.
- **How:** Take the team (or the member's own team) and the reviewer's `number` from the results page. On the server, load the submission's sent reviews ordered by id (PATTERN-005) and pick `reviews[number - 1]`; answer 404 when there is none. The review id never leaves the server.
- **Example:** api/src/grades/results.service.ts (`dispute`, `rate`)
- **Why:** The client never learns a review id that could link reviews across pages, and the number matches what the page shows.
- **Source:** code · confidence medium

## PATTERN-007 · Read, then update or create, when a CHECK spans columns the update keeps
- **Status:** candidate
- **Use when:** A row is written as "create or replace" and a CHECK constraint (PATTERN-002) involves columns that a replacement leaves unchanged, such as a submission's link and kept file.
- **How:** Inside the transaction, read the existing row, then call `update` if it exists and `create` otherwise. Do not use Prisma `upsert`.
- **Example:** api/src/submissions/submissions.service.ts (`submit`)
- **Why:** `upsert` becomes `INSERT ... ON CONFLICT DO UPDATE`, and PostgreSQL checks the CHECK on the row it would insert before it sees the conflict, so a valid replacement is refused.
- **Source:** code · confidence medium

## PATTERN-008 · A migration that creates a table or function also closes it to the Data API
- **Status:** approved
- **Use when:** A migration creates a table or a function in `public` (D-036).
- **How:** In the same migration, add `ALTER TABLE "<table>" ENABLE ROW LEVEL SECURITY;` with no policy, and write each function with `SET search_path = public` (or `ALTER FUNCTION ... SET search_path = public`).
- **Example:** api/prisma/migrations/20261202120000_rls_and_search_path/migration.sql
- **Why:** Supabase serves `public` to the anon key; a table without row level security is readable through the Data API. The two catalog tests in `api/test/schema.spec.ts` fail otherwise.
- **Source:** user · confidence high
- **Confirmed:** 2026-12-02

## PATTERN-009 · Every text through the dictionaries, never written in place
- **Status:** approved
- **Use when:** A screen shows a text, or the server sends a message to the user (D-037).
- **How:** In `web/`, add the key to `web/src/i18n/ro.ts` and `en.ts` and show it with `const t = useT()`. In `api/`, add the key to `api/src/i18n/messages.ts` with `ro` and `en`, and throw or return `msg('<key>', params)`; the global filter writes the text in the request's language. A text with a number or a date is a function of its parameters.
- **Example:** api: api/src/rubrics/rubric.dto.ts (`msg('rubrics.criterionWeight', { n })`), api/src/i18n/messages.ts; web: web/src/pages/ClassesPage.tsx (`const t = useT()`, `t.classes.teams(n)`), keys in web/src/i18n/ro.ts and en.ts.
- **Why:** TypeScript refuses a key missing in one language, so no screen shows a text left untranslated.
- **Source:** user · confidence high
- **Confirmed:** 2026-12-02

## PATTERN-010 · A table that must fit a phone stacks its rows
- **Status:** candidate
- **Use when:** A `table.data` has long values, such as emails, or more columns than fit 390 px.
- **How:** Add the class `stack` to the table and `data-label={<the column's dictionary text>}` to every `td`. Below 48rem the header is hidden and each row becomes a block with the column name beside the value (`web/src/styles.css`).
- **Example:** web/src/pages/ProfessorsPage.tsx, web/src/pages/AdminsPage.tsx
- **Why:** A sideways-scrolling table hides columns on a phone, and breaking long words in a narrow column makes them unreadable.
- **Source:** code · confidence medium

## PATTERN-011 · Every foreign key gets an index that starts with its columns
- **Status:** candidate
- **Use when:** A migration adds a foreign key in `public`.
- **How:** Declare `@@index([<the key's fields>])` in `api/prisma/schema.prisma` and put Prisma's `CREATE INDEX` in the same migration (`npx prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --script` prints it). An existing index whose first columns are the key's columns already covers it.
- **Example:** api/prisma/migrations/20261202180000_foreign_key_indexes/migration.sql
- **Why:** PostgreSQL does not index the referencing side of a foreign key, so a lookup by it, or a delete of the row it points to, reads the whole table. The catalog test in `api/test/schema.spec.ts` fails otherwise.
- **Source:** user · confidence medium
- **Confirmed:** 2026-12-02
