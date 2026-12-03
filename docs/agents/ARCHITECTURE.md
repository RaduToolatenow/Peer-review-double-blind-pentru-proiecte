# Architecture — Peer-review-double-blind-pentru-proiecte

<!-- graffino-agentic:begin v1 -->
> How this repo is built, generated from the code at backfill and kept current by
> whoever changes the structure. The code wins: when this page is wrong, fix it.
<!-- graffino-agentic:end -->

## Overview
A React page talks to a NestJS API under `/api`. The API stores everything in PostgreSQL.
In production NestJS also serves the React build, so the app has one origin (D-006).
In production every request passes Cloudflare and then Render's proxy, so the API trusts exactly 3 proxy hops to read the visitor's IP (D-018).
Built so far: accounts, classes and teams, rubrics and assignments, submissions, allocation, reviews, notifications, calibration and grades (D-025), the results page (D-026), disputes (D-027), reviewer grades (D-028), the CSV export (D-029) and six cleaned submission file types (D-032). Grades are computed on read by pure functions in `api/src/grades/grade.ts`, never stored.

```text
Browser ──> React (web/)
   │
   └── /api, cookie sid ──> NestJS (api/) ──> PostgreSQL
                                              users, session, assignments, ...
```

## Parts
| Part | Path | Responsibility | Talks to |
|---|---|---|---|
| Web | `web/src/` | login page and start page | API through `web/src/api.ts` |
| Interface language | `web/src/i18n/` | the Romanian and English dictionaries (`ro.ts`, `en.ts` typed by `ro`), `LangProvider` with the choice in `localStorage`, `useT`, and the RO / EN switch (`LangSwitch`) in the menu and on the pages without an account; `api.ts` sends the language as `Accept-Language`, and `useLoad` loads again when it changes (D-037) | every page |
| App setup | `api/src/main.ts`, `api/src/configure-app.ts` | prefix, validation, sessions, the request limit (`rate-limit.ts`, D-031), static files | PostgreSQL session table |
| Auth | `api/src/auth/` | login, logout, current user, session and role guard, sign-up and password reset, the new-password check (`password-policy.ts`, D-030) | PrismaService |
| Users | `api/src/users/` | admin user list, public user shape, test accounts | PrismaService |
| Admin | `api/src/admin/` | professors and their rubrics read only (D-015), adding a professor through `AccountService.inviteStaff` and deleting one without classes or sent rubrics (D-034), inviting an admin the same way (D-035) | PrismaService, AccountService |
| Submissions | `api/src/submissions/` | upload of a link, a file or both (D-032), file type by bytes (`file-type.ts`), cleaning of PDF, DOCX, PPTX, ODT, ODP and ZIP (`clean-*.ts`, D-032), the text read back and the team's surnames looked for (`file-text.ts` with `pdfjs-dist`, `find-names.ts`, D-038), file store, download proxy under a generic name | PrismaService, Supabase Storage or a local folder |
| Allocation | `api/src/allocation/` | pure allocation rules (`allocate.ts`), the service that writes them in a locked transaction, the withdraw route (D-022) | PrismaService |
| Grades | `api/src/grades/` | pure reliability, aggregation and explanation (`grade.ts`), the shared loader (`grading.ts`), the professor's calibration reviews, the grades route (D-025), the results page routes (D-026), disputes (D-027) the professor's feedback ratings (D-028), excluded reviews and disagreement (D-039), the professor's grade override (D-042) and the CSV export (`csv.ts`, D-029) | PrismaService |
| Jobs | `api/src/jobs/` | starts pg-boss and runs `allocate-due` every minute (D-021) | AllocationService, PostgreSQL `pgboss` schema |
| Messages | `api/src/i18n/` | the typed catalog of every server message in Romanian and English (`messages.ts`, `msg(key, params)` and `translate`), the request's language from `Accept-Language` (`lang.ts`, `langOf` and the `@Lang()` decorator), and the global filter that writes an error's message in that language (`i18n.filter.ts`, D-037) | every module that throws or returns a message |
| Database access | `api/src/prisma/` | shared Prisma client | PostgreSQL |
| Schema | `api/prisma/` | schema, migrations, seed | PostgreSQL |

## Data flow
Login:
1. The login page posts the email and password to `/api/auth/login`.
2. `LoginDto` validates the body and `AuthService` checks the argon2 hash.
3. The controller regenerates the session and stores the user id.
4. Each protected request passes `SessionGuard`, which reads the user and role from the database.

## State and storage
| What | Where | Owner | Notes |
|---|---|---|---|
| Domain data | PostgreSQL tables, see `docs/db-schema.md` | Prisma migrations | 20 tables |
| Sessions | PostgreSQL `session` table | connect-pg-simple | 8-hour cookie |
| Job queue | PostgreSQL `pgboss` schema | pg-boss | created by pg-boss on first start |

## Configuration
| Name | Where set | Used by | Notes |
|---|---|---|---|
| `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` | `.env` | Docker Compose | local only |
| `DATABASE_URL` | `.env` | API, Prisma | |
| `TEST_DATABASE_URL` | `.env` | tests | |
| `SESSION_SECRET` | `.env` | session cookie | |
| `PORT` | `.env` | API | default 3000 |
| `SEED_ADMIN_PASSWORD`, `SEED_PROFESSOR_PASSWORD`, `SEED_STUDENT_PASSWORD` | `.env` | seed | |
| `NODE_ENV` | host | API | `production` enables secure cookies |
| `JOBS` | `.env`, tests | Jobs | `off` stops pg-boss from starting; tests set it |
<!-- names only, never values -->

## Build, deploy, runtime
`npm run build` builds React, then NestJS. `npm start` runs `api/dist/main.js`.
CI is in `.github/workflows/ci.yml`. Every push to `main` deploys to Render, with the database on Supabase (D-009). Every table in `public` has row level security on with no policies, so the Supabase Data API reads nothing; the app connects as the tables' owner (D-036). Uploads are read and cleaned one at a time on the whole server (`UploadQueue` before multer, D-044), so cleaning fits the free plan's memory. Every response carries security headers set in `configureApp`: a Content-Security-Policy that allows only this origin and no framing, `nosniff`, `no-referrer`, and HSTS in production (D-043).

## Boundaries
- Authentication and roles are enforced on the server by `SessionGuard` (D-005, D-010).
- New passwords are checked on the server against common ones, repeats and the email's name (D-030).
- Every `/api` request except the health check counts toward 120 a minute per account, or per IP without a session; over it, 429 (D-031).
- `PUBLIC_USER_SELECT` limits which user fields leave the server.
- Code never writes a user-facing text in place: it throws or returns `msg(key, params)`, and the text is chosen from `Accept-Language` when the response is written (D-037). Emails and CSV exports stay Romanian.
- Allocation keeps who reviews what inside the server: no route returns another reviewer's id or email (D-014, D-022).
