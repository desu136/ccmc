# Traceability & Verification Matrix — CAF-SRS-001 v1.0

This document maps every Acceptance Test (`AT-01`..`AT-15`), Functional Requirement, Non-Functional Requirement (including `NFR-COMP-01..04`), and Business Rule (`BR-01`..`BR-17`, including `BR-12`) to automated tests, runtime controls, or pending Task 19 production checks.

## Status Legend

- **Passed:** Verified against the current codebase via automated unit, PostgreSQL 17 integration, build, or mobile Playwright E2E tests.
- **Not verified:** Requires the Task 19 production deployment environment (Vercel + managed PostgreSQL) or post-launch user acceptance; local pre-production equivalents are noted.
- **Failed:** Any check failing verification (none currently).

---

## 1. Performance Benchmark Summary (`AT-14`, `NFR-PER-01`, `NFR-PER-02`)

Measured locally against PostgreSQL 17 (`cafeteria_test`, Docker container on `127.0.0.1:5434`) via `tests/integration/performance.test.ts` on **5,000 seeded students** with active contracts, lunch entitlements, and confirmed payments (40 samples each):

| Metric | Target | Measured (Local PG 17) | Target-Env Status |
|---|---|---|---|
| ID search (`CAF-XXXX`) + eligibility | p95 < 1000 ms | **109.04 ms** | Not verified in production (pending Task 19) |
| Atomic meal recording | p95 < 1000 ms | **78.64 ms** | Not verified in production (pending Task 19) |

---

## 2. Acceptance Tests (`AT-01`..`AT-15`)

| ID | Scenario | Status | Automated Evidence / Script |
|---|---|---|---|
| AT-01 | Register student with unique `CAF-` ID | Passed | `tests/integration/students.test.ts`, `tests/e2e/meal-check.spec.ts` |
| AT-02 | Partial name search + paginated results | Passed | `tests/integration/student-search.test.ts` |
| AT-03 | Inactive student blocked from meals | Passed | `src/features/meals/eligibility.test.ts` |
| AT-04 | Unpaid contract blocked from meals | Passed | `tests/integration/meal-recording.test.ts`, `tests/integration/eligibility.test.ts` |
| AT-05 | Expired contract blocked from meals | Passed | `tests/integration/meal-recording.test.ts`, `src/features/meals/eligibility.test.ts` |
| AT-06 | Meal outside contract entitlements blocked | Passed | `tests/integration/meal-recording.test.ts`, `src/features/meals/eligibility.test.ts` |
| AT-07 | Eligible student meal recorded + confirmation | Passed | `tests/integration/meal-recording.test.ts`, `tests/e2e/meal-check.spec.ts` |
| AT-08 | Duplicate same meal same day blocked | Passed | `tests/integration/meal-recording.test.ts` (incl. 25 concurrent requests), `tests/integration/schema-constraints.test.ts` |
| AT-09 | Different meal types allowed on same day | Passed | `tests/integration/meal-recording.test.ts`, `tests/e2e/meal-check.spec.ts` |
| AT-10 | Void incorrect meal with reason + exclude from totals | Passed | `tests/integration/meal-history.test.ts`, `tests/integration/daily-reports.test.ts`, `tests/e2e/meal-history.spec.ts` |
| AT-11 | Daily report counts by meal type excluding voided | Passed | `tests/integration/daily-reports.test.ts`, `tests/e2e/daily-reports.spec.ts` |
| AT-12 | Tenant isolation across cafeterias | Passed | `tests/integration/authorization.test.ts`, `students.test.ts`, `contracts.test.ts`, `payments.test.ts`, `eligibility.test.ts`, `meal-recording.test.ts`, `meal-history.test.ts`, `daily-reports.test.ts`, `staff.test.ts` |
| AT-13 | Mobile operation (360px viewport, no overflow) | Passed | `tests/e2e/ui-shell.spec.ts`, `meal-check.spec.ts`, `meal-history.spec.ts`, `daily-reports.spec.ts`, `staff.spec.ts` |
| AT-14 | p95 < 1 s in target environment | Not verified | Local PG 17 passed (`109.04 ms` / `78.64 ms` in `tests/integration/performance.test.ts`); target-env run pending Task 19 |
| AT-15 | Network/DB failure does not commit or claim meal | Passed | `tests/integration/meal-recording.test.ts`, `tests/e2e/meal-check.spec.ts` |

---

## 3. Functional Requirements (`FR-*`)

| Requirement IDs | Area | Status | Evidence |
|---|---|---|---|
| `FR-AUTH-01`..`FR-AUTH-05` | Login, logout, session validation, role enforcement, generic errors | Passed | `tests/integration/auth.test.ts`, `tests/integration/authorization.test.ts`, `tests/e2e/ui-shell.spec.ts` |
| `FR-AUTH-06` | Owner creates, deactivates (ends sessions), reactivates staff | Passed | `tests/integration/staff.test.ts`, `tests/e2e/staff.spec.ts` |
| `FR-STU-01`..`FR-STU-05` | Register, unique ID, edit, deactivate/reactivate, preserve history | Passed | `tests/integration/students.test.ts`, `src/features/students/format.test.ts`, `src/features/students/schema.test.ts` |
| `FR-CON-01`..`FR-CON-07` | Draft/edit/activate/suspend/resume/cancel contracts, no overlap | Passed | `tests/integration/contracts.test.ts`, `tests/integration/schema-constraints.test.ts`, `src/features/contracts/rules.test.ts` |
| `FR-PAY-01`..`FR-PAY-09` | Pending/confirmed/failed/refunded payments, exact Decimal balances, lock | Passed | `tests/integration/payments.test.ts`, `src/features/payments/calculation.test.ts`, `src/lib/money.test.ts` |
| `FR-ELIG-01`..`FR-ELIG-07` | 6-check server eligibility engine + Addis Ababa date | Passed | `src/features/meals/eligibility.test.ts`, `tests/integration/eligibility.test.ts`, `src/lib/time.test.ts` |
| `FR-MEAL-01`..`FR-MEAL-06` | Atomic meal recording, explicit meal selection, duplicate protection | Passed | `tests/integration/meal-recording.test.ts`, `tests/e2e/meal-check.spec.ts` |
| `FR-HIST-01`..`FR-HIST-05` | Student & date history, void with reason, no double-void, replacement | Passed | `tests/integration/meal-history.test.ts`, `src/features/meals/schema.test.ts`, `tests/e2e/meal-history.spec.ts` |
| `FR-REP-01`..`FR-REP-04` | Daily counts & paginated served lists in cafeteria timezone, excluding voided | Passed | `tests/integration/daily-reports.test.ts`, `src/features/reports/schema.test.ts`, `tests/e2e/daily-reports.spec.ts` |

---

## 4. Non-Functional Requirements & Business Rules

| ID | Summary | Status | Evidence |
|---|---|---|---|
| `NFR-PER-01` | ID search + eligibility < 1 s (p95) | Not verified | Local PG 17 `109.04 ms` (`tests/integration/performance.test.ts`); production p95 pending Task 19 |
| `NFR-PER-02` | Meal recording < 1 s (p95) | Not verified | Local PG 17 `78.64 ms` (`tests/integration/performance.test.ts`); production p95 pending Task 19 |
| `NFR-PER-03` | Indexed lookups for ID, name, contract, meal records | Passed | `prisma/migrations/20261215000000_init/migration.sql`, `tests/integration/student-search.test.ts` (10,000-row EXPLAIN check) |
| `NFR-PER-04` | No full-table browser loads | Passed | Paginated server queries in `students/repository.ts`, `contracts/repository.ts`, `meals/repository.ts`, `reports/repository.ts` |
| `NFR-PER-05` | Paginated name search | Passed | `tests/integration/student-search.test.ts` |
| `NFR-SEC-01`..`07` | Auth, Argon2id, HttpOnly/Secure/SameSite cookies, RBAC, Zod/Prisma, safe errors/logs, data minimization | Passed | `src/lib/password.test.ts`, `src/lib/csrf.test.ts`, `src/lib/logger.test.ts`, `tests/integration/authorization.test.ts`, `tests/e2e/security.spec.ts` |
| `NFR-SEC-08` | Production HTTPS & HSTS | Not verified | Configured (`next.config.ts` HSTS + `Secure` cookies in production); live TLS verified in Task 19 |
| `NFR-REL-01`..`04`, `06` | Atomic meal tx, preserved history, non-deleted voided rows, safe failure UI | Passed | `tests/integration/meal-recording.test.ts`, `meal-history.test.ts`, `tests/e2e/meal-check.spec.ts` |
| `NFR-REL-05` | Production DB backup & tested restore | Not verified | Scheduled for Task 19 (Deployment and handover) |
| `NFR-USE-01`..`05` | Mobile-first 360px+, >= 44px touch targets, consistent badges, clear errors | Passed | `src/components/ui/app-shell.test.ts`, `tests/e2e/ui-shell.spec.ts`, `meal-check.spec.ts` |
| `NFR-MNT-01`..`04` | Layered architecture, strict TS, tested domain rules, Prisma migrations | Passed | `npm run lint`, `npm run typecheck`, `npm run test:unit`, `npm run test:integration` |
| `NFR-COMP-01`..`04` | Chrome/Safari/Edge mobile support, cafeteria timezone & currency (`ETB`), centralized English UI strings (`src/lib/strings.ts`) | Passed | `src/lib/time.test.ts`, `src/lib/money.test.ts`, `src/lib/strings.ts`, `playwright.config.ts` (`mobile-chromium`) |
| `BR-01`..`BR-17` (incl. `BR-12`) | Business rules: staff/owner split, contract overlap prevention, Decimal balances, once-per-meal-per-day in cafeteria TZ, no hard deletes on deactivation/cancellation/expiry (`BR-12`), void-with-reason (`BR-13`), explicit meal selection (`BR-16`) | Passed | `tests/integration/contracts.test.ts`, `payments.test.ts`, `students.test.ts`, `meal-recording.test.ts`, `meal-history.test.ts`, `schema-constraints.test.ts` |
