# Contracts — Peer-review-double-blind-pentru-proiecte

<!-- graffino-agentic:begin v1 -->
> Promises across a boundary. **Provided:** this repo owns the contract; the text
> lives here only. **Consumed:** a link to the provider's entry plus the fields this
> repo relies on. **External:** what we rely on from a third-party service.
> Changing a provided contract is a PROPOSAL (AGENTS.md → The gate) and the plan
> lists the consumers' files too. Status: `approved` · `proposed` · `superseded-by`.
<!-- graffino-agentic:end -->

## Index
- C-001 · HTTP API under /api · provided

---

## Provided

### C-001 · HTTP API under /api
- **Status:** approved
- **Interface:** HTTP routes under `/api`, JSON except the CSV exports (D-029), documented in [API.md](../API.md).
- **Consumers:** `web/src/api.ts`
- **Shape:** Routes, bodies and status codes as listed in API.md. The session is the httpOnly cookie `sid`.
- **Rules:** Authentication and roles are checked on the server. A user response never contains the password hash. No response says who reviewed or contains a student's email (D-014). A professor only reaches their own rubrics, classes and assignments (D-015). Messages (`message` in errors and success bodies, notification titles and texts) are in English when `Accept-Language` starts with `en`, and in Romanian otherwise (D-037). A submission carries its name warning (D-038); a team's results mark excluded reviews by number (D-039); `GET /api/my/reviews` lists the student's reviews (D-040). An assignment carries `reviewerWeight`; grades carry `excludedCount`; a student's results carry `finalGrade` (D-041); disputing or rating an excluded review answers 409 (D-039). The professor overrides a team's grade with `POST /api/assignments/:id/teams/:teamId/grade-overrides`; results carry `grade` (the grade that counts), `computedGrade`, `override` and `overrides`, and grades carry `overridden`, the teams with an override and their computed grade (D-042).
- **Evidence:** api/src/auth/auth.controller.ts, api/src/users/users.controller.ts, api/src/rubrics/, api/src/classes/, api/src/assignments/, api/src/admin/, api/src/submissions/, api/src/auth/account.service.ts, api/src/auth/join.controller.ts, api/src/grades/grades.controller.ts, api/test/*-api.spec.ts
- **Source:** user · confidence high
- **Confirmed:** 2026-12-03

## Consumed

## External
