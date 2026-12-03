# Decisions — Stack and deploy

> Part of [DECISIONS.md](../DECISIONS.md), whose index lists every live decision. Status `approved` means obey.

## D-001 · TypeScript, React, PostgreSQL and pg-boss
- **Status:** approved
- **Date:** 2026-11-08
- **Rule:** The API is TypeScript on Node, the UI is React, data lives in PostgreSQL, and scheduled jobs use pg-boss.
- **Why:** The user chose this stack. Phase-closing jobs need a queue, and pg-boss provides one without a separate Redis service.
- **Rejected:** Next.js full-stack, Laravel and Django, offered as alternatives during setup.
- **Evidence:** api/package.json, web/package.json; pg-boss is added with the first job.
- **Source:** user · confidence high
- **Confirmed:** 2026-11-17

## D-002 · NestJS for the API
- **Status:** approved
- **Date:** 2026-11-08
- **Rule:** The API is built with NestJS.
- **Why:** The user chose NestJS for its ready-made module structure.
- **Rejected:** Fastify directly, which has less built-in structure.
- **Evidence:** api/package.json, api/src/app.module.ts
- **Source:** user · confidence high
- **Confirmed:** 2026-11-30

## D-004 · Prisma for schema and migrations
- **Status:** approved
- **Date:** 2026-11-08
- **Rule:** The schema and versioned migrations use Prisma, pinned to a stable 7.x release. Prisma writes each migration as a readable SQL file.
- **Why:** The schema is due at the checkpoint, and SQL migration files can be read and extended with CHECK constraints. The latest npm tag for Prisma is a release candidate, so it is not used.
- **Rejected:** Prisma 8 release candidates.
- **Evidence:** api/prisma/schema.prisma, api/prisma/migrations/
- **Source:** user · confidence high
- **Confirmed:** 2026-11-30

## D-006 · NestJS serves the React build from one origin
- **Status:** approved
- **Date:** 2026-11-08
- **Rule:** In production one NestJS service serves the API under `/api` and the React build. Locally, Vite proxies `/api` to NestJS.
- **Why:** The session cookie works without CORS, and there is one service to deploy.
- **Rejected:** A separately hosted React app, which needs CORS and two services.
- **Evidence:** api/src/main.ts, web/vite.config.ts
- **Source:** user · confidence high
- **Confirmed:** 2026-12-03

## D-008 · NestJS stays on major version 11
- **Status:** approved
- **Date:** 2026-11-17
- **Rule:** The API uses NestJS 11 and is compiled as CommonJS. Moving to NestJS 12 needs a new decision.
- **Why:** NestJS 12 is ESM-only. The API, Jest with ts-jest and the Prisma client (`moduleFormat = "cjs"`) are set up as CommonJS.
- **Rejected:** NestJS 12 with a switch of the whole API to ES modules.
- **Evidence:** api/package.json, api/tsconfig.json, api/prisma/schema.prisma
- **Source:** user · confidence high
- **Confirmed:** 2026-12-03

## D-009 · Deploy on Render and Supabase
- **Status:** approved
- **Date:** 2026-11-17
- **Rule:** The app runs as one Render free web service. PostgreSQL is a Supabase free project, reached through the session pooler on port 5432. Both are in Frankfurt. Migrations run in the Render build command, and every push to `main` deploys automatically.
- **Why:** Both plans are free and give HTTPS. The session pooler works over IPv4, which Render needs. Port 5432 keeps Prisma migrations and the session store working, unlike the transaction pooler.
- **Rejected:** Neon, because pg-boss polling would use up its free compute hours. Supabase direct connection (IPv6 only) and transaction pooler.
- **Evidence:** the Render service settings; AGENTS.md section 5.
- **Source:** user · confidence high
- **Confirmed:** 2026-12-03

## D-036 · Row level security on every table in public
- **Status:** approved
- **Date:** 2026-12-02
- **Rule:** Every table in the `public` schema has row level security on, with no policies and without `FORCE`. The app connects as the owner of the tables, which row level security does not apply to. Our functions in `public` set `search_path = public`. The `pgboss` functions stay as pg-boss creates them.
- **Why:** The Supabase linter (2026-12-02) flagged 22 tables with row level security off (ERROR) and 19 functions with a mutable search_path (WARN). Supabase serves `public` through its Data API to the `anon` and `authenticated` roles, and the anon key is not a secret, so anyone with it could read `users`, `session` or `email_tokens`. The app does not use the Data API.
- **Rejected:** Policies for `anon` or `authenticated` (the app never uses them); `REVOKE` from those roles (they do not exist locally, so the migration would fail in tests and CI); an event trigger that turns row level security on for new tables (a test catches them instead); `search_path = ''` with qualified names (rewrites every function); changing the `pgboss` functions (pg-boss recreates them on upgrade, and none is `SECURITY DEFINER`).
- **Evidence:** api/prisma/migrations/20261202120000_rls_and_search_path/migration.sql, api/test/schema.spec.ts.
- **Source:** user · confidence high
- **Confirmed:** 2026-12-02

## D-043 · Security headers on every response
- **Status:** approved
- **Date:** 2026-12-03
- **Rule:** Every response, from the API and the React build, carries `Content-Security-Policy: default-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff` and `Referrer-Policy: no-referrer`, and in production `Strict-Transport-Security: max-age=31536000`. Express does not send `X-Powered-By`. Our own middleware in `configureApp` sets them. A script, style, font or image from another domain needs a change to this decision.
- **Why:** The security review of 2026-12-03 found none of these headers on the live site. The page loads only from its own origin (D-006), so a strict policy costs nothing; `no-referrer` keeps links such as `/parola-noua/<token>` from leaving the page.
- **Rejected:** `helmet` (a new dependency for five fixed headers); a Cloudflare rule (`onrender.com` is not the user's domain); HSTS outside production (local runs over HTTP); `includeSubDomains` and `preload` (the domain is Render's).
- **Evidence:** api/src/configure-app.ts (`securityHeaders`), api/test/security-headers-api.spec.ts; on 2026-12-03 the built app opened every main page for a student, a professor and an admin, light and dark, with no CSP violation in the console, and the CSV and file downloads worked.
- **Source:** user · confidence high
- **Confirmed:** 2026-12-03
