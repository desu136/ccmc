# Progress Log (`docs/PROGRESS.md`)

**Current phase:** Phase D — Meal operations (the core)  
**Current task:** Task 13 complete; design review pending approval; ready for Task 14 on `"next"`  
**Last updated:** 2026-12-18 (design review: `docs/DESIGN_REVIEW_MEAL_CONTRACT_LOGIC.md`)

---

## Task Status

| Task | Title | Status | Commit |
|---|---|---|---|
| 0 | Intake and plan | Done | Task 0 commit (`9dc0505`) |
| 1 | Folder structure and tooling | Done | Task 1 commit (`e58488b`) |
| 2 | Environment and database connection | Done | Task 2 commit (`6b944dd`) |
| 3 | Schema, migrations and seed | Done | Task 3 commit (`a19ecbf`) |
| 4 | Authentication | Done | Task 4 commit (`c34bce9`) |
| 5 | Authorization and tenant isolation | Done | Task 5 commit (`7bc666f`) |
| 6 | Mobile-first UI shell | Done | Task 6 commit (`17a4fd6`) |
| 7 | Students | Done | Task 7 commit (`da10ae5`) |
| 8 | Student search | Done | Task 8 commit (`43e549a`) |
| 9 | Contracts | Done | Task 9 commit (`29e5a58`) |
| 10 | Payments | Done | Task 10 commit (`77e4bb7`) |
| 11 | Eligibility engine | Done | Task 11 commit (`4a5921e`) |
| 12 | Atomic meal recording | Done | Task 12 commit (`24a5441`) |
| 13 | Meal-check screen | Done | Task 13 commit (`c826fbf`) |
| 14 | History and voiding | Done | Task 14 commit (`b4554f0`) |
| 15 | Daily reports | Done | Task 15 commit (`72953ad`) |
| 16 | Staff accounts | Done | Task 16 commit (`af1ba65`) |
| 17 | Security and failure review | Done | Task 17 commit (`8ccaa64`) |
| 18 | Acceptance and performance | Done | Task 18 commit |
| 19 | Deployment and handover | Pending | — |

---

## Completed Tasks

### Task 13 — Meal-check screen
- **What was done:**
  - Enhanced `StudentSearch` (`src/features/students/components/student-search.tsx`) and `FormField` (`src/components/ui/form-field.tsx`) with `resetSignal` and input ref focus so clearing for the next student is immediate.
  - Built the mobile-first `MealCheckWorkspace` (`src/features/meals/components/meal-check-workspace.tsx`): autofocused search, student & contract card (status, validity, payment progress, permitted meals, cafeteria-local service date), and three large `>= 56px` meal buttons (`Breakfast`, `Lunch`, `Dinner`) on one screen.
  - Enforced no optimistic meal commits: buttons disable while saving, success shows confirmation + `"Next student"` quick reset and refreshes eligibility from the server, and lost connections explicitly warn `"The meal was NOT confirmed"` and recheck status.
  - Added Playwright mobile E2E test (`tests/e2e/meal-check.spec.ts`) covering sign-in, student/contract/payment setup, search -> select -> record Lunch -> refresh to `Served`, and simulated network failure on Dinner; updated `.github/workflows/ci.yml` to migrate/seed `postgres_test` for E2E.
- **Requirement IDs covered:** `SRS 4.1`, `9.1`, `NFR-USE-02`, `UC-04`, `UC-05`, `AT-13`, `AT-15`.
- **Decisions made:**
  - None.
- **Open questions / carry-forward notes:**
  - Ready for Phase E: Task 14 (History and voiding).

### Task 12 — Atomic meal recording
- **What was done:**
  - Added `recordMealSchema` (`src/features/meals/schema.ts`), transactional `recordMeal` (`src/features/meals/service.ts`), and `POST /api/meals/record` (`src/app/api/meals/record/route.ts`, guarded by `isSameOriginRequest` + `requireApiSession("meals:record")`).
  - Inside a single PostgreSQL transaction, `recordMeal` acquires `FOR UPDATE` row locks on the student and their contracts, reruns `evaluateStudentEligibility`, inserts the `SERVED` record, and maps partial unique-index violations (`23505` / `P2002`) to `ConflictError("Already served today.")`.
  - Added PostgreSQL integration tests (`tests/integration/meal-recording.test.ts`) covering `AT-03..09`, 25 simultaneous requests producing exactly 1 `SERVED` row, simulated database failure rollback, and cross-cafeteria isolation.
- **Requirement IDs covered:** `FR-MEAL-01..08`, `NFR-REL-01`, `NFR-REL-02`, `NFR-REL-06`, `AT-03..09`.
- **Decisions made:**
  - Lock both `students` and `contracts` rows with `FOR UPDATE` inside `recordMeal` so concurrent contract suspension/cancellation or payment refunds serialize cleanly with meal recording.
- **Open questions / carry-forward notes:**
  - Ready for Task 13 (Meal-check screen).

### Task 11 — Eligibility engine
- **What was done:**
  - Implemented pure eligibility engine `evaluateStudentEligibility` (`src/features/meals/eligibility.ts`) returning `AVAILABLE`, `SERVED`, or `UNAVAILABLE` with explicit reason codes for each meal type, applying SRS 9.2 checks 2–6 in order.
  - Implemented minimal-query service `getStudentEligibility` (`src/features/meals/service.ts`, authorizing `eligibility:read` first per `IMPL-08`, computing service date in cafeteria timezone, and loading meal types + student/contracts/payments/today's served records in 2 parallel queries) and `GET /api/students/[id]/eligibility`.
  - Added table-driven unit tests (`src/features/meals/eligibility.test.ts`) covering every rule, contract state, payment state, and inclusive date boundary, plus PostgreSQL integration tests (`tests/integration/eligibility.test.ts`) covering `STAFF` access, Addis Ababa midnight rollover, voided-meal exclusion, and cross-cafeteria isolation.
- **Requirement IDs covered:** `FR-ELG-01..09`, `BR-03..09`, `BR-16`, `SRS 9.2`, `IMPL-08`.
- **Decisions made:**
  - None beyond `IMPL-08` (authorize first, then checks 1–6).
- **Open questions / carry-forward notes:**
  - Ready for Task 12 (Atomic meal recording).

### Task 10 — Payments
- **What was done:**
  - Implemented `calculatePaymentTotals` (`src/features/payments/calculation.ts`), Zod payment schemas (`src/features/payments/schema.ts`), transactional payment service (`src/features/payments/service.ts`), and Server Actions (`src/features/payments/actions.ts`).
  - Implemented `IMPL-10` (`PENDING` by default unless `"money received"` is ticked; `PENDING -> CONFIRMED` or `FAILED`; `DRAFT`/`ACTIVE`/`SUSPENDED` accept payments, `CANCELLED` rejects) and `IMPL-06` (`OWNER`-only `CONFIRMED -> REFUNDED` with required reason and confirmation step, retaining record and excluding from confirmed totals).
  - Used PostgreSQL `SELECT ... FOR UPDATE` row locking on the contract row so concurrent payment entries or confirmations cannot exceed the contract balance (`FR-PAY-07`).
  - Added mobile-first `PaymentForm` and `PaymentList` components to `/contracts/[id]`.
  - Added unit tests (`src/features/payments/calculation.test.ts`) and PostgreSQL integration tests (`tests/integration/payments.test.ts`) covering partial, exact, pending, failed, refunded, Decimal precision, `FOR UPDATE` concurrency, `STAFF` denial, and cross-cafeteria isolation.
- **Requirement IDs covered:** `FR-PAY-01..09`, `BR-05`, `BR-06`, `BR-17`, `SRS 9.3`.
- **Decisions made:**
  - Remaining entry balance deducts both `CONFIRMED` and `PENDING` payments so confirming existing `PENDING` entries cannot overpay the contract.
- **Open questions / carry-forward notes:**
  - Ready for Phase D (Meal operations): Task 11 (Eligibility engine).

### Task 9 — Contracts
- **What was done:**
  - Implemented contract validation & lifecycle rules (`src/features/contracts/schema.ts`, `src/features/contracts/rules.ts`), cafeteria-scoped repository (`src/features/contracts/repository.ts`), service (`src/features/contracts/service.ts`), and Server Actions (`src/features/contracts/actions.ts`).
  - Enforced `IMPL-04` state machine (`DRAFT -> ACTIVE`, `ACTIVE <-> SUSPENDED`, `DRAFT|ACTIVE|SUSPENDED -> CANCELLED`), `IMPL-05` (`DRAFT`-only editing, blocking `totalAmount < confirmed + pending`), `BR-11` (at least one meal required before activation), inclusive start/end dates (`FR-CON-09`), derived `isExpired` (`SRS 9.4`), and friendly `ConflictError` on `btree_gist` overlap exclusion (`23P01`).
  - Built mobile-first contract screens (`/contracts`, `/contracts/new`, `/contracts/[id]`) with payment progress summary, meal checkboxes, draft editing, and `ConfirmDialog` for cancellation; linked contracts from `/students/[id]`.
  - Added unit tests (`src/features/contracts/rules.test.ts`) and PostgreSQL integration tests (`tests/integration/contracts.test.ts`) covering inclusive dates, activation without meals, draft payment floor, simultaneous overlapping activations, `STAFF` denial, and cross-cafeteria isolation.
- **Requirement IDs covered:** `FR-CON-01..09`, `BR-04`, `BR-10`, `BR-11`, `BR-12`, `UC-03`, `SRS 9.4`.
- **Decisions made:**
  - Contracts start in `DRAFT` so meals/dates/amount can be edited before explicit activation.
- **Open questions / carry-forward notes:**
  - Ready for Task 10 (Payments).

### Task 8 — Student search
- **What was done:**
  - Implemented indexed cafeteria-scoped search (`searchStudentsInCafeteria` in `src/features/students/repository.ts`, `searchStudents` in `src/features/students/service.ts`, `searchStudentsSchema` in `src/features/students/schema.ts`): exact ID match (`CAF-000125`, `000125`, or `125`) first, followed by paginated partial name search (`ILIKE` backed by `students_full_name_trgm_idx`).
  - Added `GET /api/students/search` (`src/app/api/students/search/route.ts`) guarded by `requireApiSession("students:search")` (accessible to both `OWNER` and `STAFF`).
  - Built debounced `StudentSearch` client component (`src/features/students/components/student-search.tsx`) with `AbortController` + monotonic request ID to ignore stale responses, loading state, `"No student found"` empty state, network-error retry, and paginated `"Load more results"`; wired into `/meal-check` (`MealCheckWorkspace`) and `/students`.
  - Added integration tests (`tests/integration/student-search.test.ts`) verifying exact-ID priority, pagination, `STAFF` access, tenant isolation, and `EXPLAIN (FORMAT JSON)` index usage (`students_cafeteria_id_student_number_key` and `students_full_name_trgm_idx`) on a 10,000-student dataset.
- **Requirement IDs covered:** `FR-SRCH-01..07`, `NFR-PER-03..05`, `AT-02`.
- **Decisions made:**
  - Used `250ms` debounce with `AbortController` and monotonic request counter to prevent out-of-order search responses from overwriting newer input.
- **Open questions / carry-forward notes:**
  - Ready for Task 9 (Contracts).

### Task 7 — Students
- **What was done:**
  - Implemented student number formatting and query parsing (`src/features/students/format.ts`, `CAF-000125` format per `IMPL-03`), Zod validation (`src/features/students/schema.ts`, required `fullName` max 160, optional `phone`, nothing else per `NFR-SEC-07`), cafeteria-scoped repository (`src/features/students/repository.ts`), service (`src/features/students/service.ts`), and Server Actions (`src/features/students/actions.ts`).
  - Built mobile-first student pages and components: `/students` (paginated list with status badges), `/students/new` (registration form), and `/students/[id]` (detail view with contract/meal history counts, edit form, and deactivate with `ConfirmDialog` / reactivate).
  - Added unit tests (`src/features/students/format.test.ts`, `src/features/students/schema.test.ts`) and PostgreSQL integration tests (`tests/integration/students.test.ts`) verifying concurrent unique student number generation, history preservation on deactivation/reactivation, `STAFF` permission denial, and cross-cafeteria isolation.
- **Requirement IDs covered:** `FR-STU-01..07`, `BR-01..03`, `BR-12`, `UC-02`, `UC-08`, `AT-01`.
- **Decisions made:**
  - Student mutations use Next.js Server Actions (`src/features/students/actions.ts`) backed by `requireApiSession("students:write")` and `service.ts`.
- **Open questions / carry-forward notes:**
  - Ready for Task 8 (Student search).

### Task 6 — Mobile-first UI shell
- **What was done:**
  - Created centralized English UI strings (`src/lib/strings.ts`, `IMPL-07` / `NFR-COMP-04`).
  - Built large, plain, high-contrast mobile-first UI primitives in `src/components/ui/`: `Button` (`>= 48px` height), `FormField` (`>= 48px` height, inline validation errors), `StatusBadge` (consistent SRS states), `StatusBanner` / `LoadingState` / `EmptyState` / `NetworkErrorState`, `ConfirmDialog` (keyboard-accessible modal with `Escape` and focus management), and `AppShell` (360px-first sticky header, role-aware navigation, skip-to-content link).
  - Wired `ProtectedAppLayout` (`src/app/(app)/layout.tsx`) and permission-guarded placeholder pages for `/students`, `/contracts`, `/reports/daily`, and `/staff`; updated `LoginForm`, `LogoutButton`, `/login`, and `/meal-check` to use the shared UI primitives.
  - Added unit tests (`src/components/ui/app-shell.test.ts`) and mobile 360×800 E2E tests (`tests/e2e/ui-shell.spec.ts`) verifying touch target heights (`>= 44px`), zero horizontal overflow, keyboard navigation (`Tab` / `Enter`), and protected-route redirects.
- **Requirement IDs covered:** `SRS 4.1`, `NFR-USE-01`, `NFR-USE-03..05`, `NFR-COMP-04`.
- **Decisions made:**
  - `STAFF` navigation shows only `Meal Check` (no bottom/top nav tabs), while `OWNER` sees `Meal Check`, `Students`, `Reports`, and `Staff` in a 4-column bar that fits 360px viewports without horizontal scrolling.
- **Open questions / carry-forward notes:**
  - Ready for Phase C (Records): Task 7 (Students).

### Task 5 — Authorization and tenant isolation
- **What was done:**
  - Implemented centralized typed permission map (`src/lib/permissions.ts`) enforcing `IMPL-01` (`OWNER` all permissions; `STAFF` restricted to `students:search`, `eligibility:read`, `meals:record`).
  - Implemented safe domain error classes and JSON mapper (`src/lib/errors.ts`), server authorization guards (`src/lib/auth-guard.ts`: `requireAuth`, `requireApiSession`, `requirePageSession`) returning a typed `AuthContext`, and cafeteria-scoped repository helpers (`src/lib/tenant.ts`: `scopeWhereByCafeteria`, `assertTenantRecord`).
  - Updated `src/app/(app)/meal-check/page.tsx` to use `requirePageSession("meals:record")`.
  - Created a reusable two-cafeteria integration fixture (`tests/integration/fixtures/two-cafeterias.ts`) and added unit (`src/lib/permissions.test.ts`) and integration tests (`tests/integration/authorization.test.ts`) proving unauthenticated requests, forbidden `STAFF` actions, and cross-cafeteria reads/writes fail safely.
- **Requirement IDs covered:** `FR-AUTH-05`, `NFR-SEC-01`, `NFR-SEC-04`, `BR-15`, `AT-12`.
- **Decisions made:**
  - Cross-cafeteria lookups unwrap via `assertTenantRecord` to `NotFoundError` (404) so records in other cafeterias behave identically to non-existent records.
- **Open questions / carry-forward notes:**
  - Every subsequent feature task will reuse `tests/integration/fixtures/two-cafeterias.ts` to verify role permissions and tenant isolation on its own operations.

### Task 4 — Authentication
- **What was done:**
  - Recorded `IMPL-13` (async `crypto.argon2` with zero external Argon2 packages) and `IMPL-14` (dropped in-memory login rate limiter by owner decision) in `docs/DECISIONS.md`.
  - Implemented `src/lib/csrf.ts` (`isSameOriginRequest`), `src/lib/session.ts` (`HttpOnly`, `SameSite=Lax`, `Secure` in production, `getCurrentSession`), `src/features/auth/schema.ts`, `src/features/auth/repository.ts`, and `src/features/auth/service.ts` (`loginWithPassword`, `authenticateSessionToken`, `logoutBySessionToken`, constant-time dummy Argon2id check for unknown emails).
  - Updated `src/lib/password.ts` to use Node.js 24's async `crypto.argon2` (`promisify(argon2)`) so login hashing does not block the event loop during meal-rush traffic.
  - Implemented `POST /api/auth/login` and `POST /api/auth/logout`, mobile-first `/login` page (`src/app/(auth)/login/page.tsx`, `LoginForm`), protected `/meal-check` landing stub (`src/app/(app)/meal-check/page.tsx`, `LogoutButton`), and `/` redirect logic (`src/app/page.tsx`). No public registration route exists (`FR-AUTH-07`).
  - Added unit tests (`src/lib/csrf.test.ts`, `src/lib/password.test.ts`) and PostgreSQL integration tests (`tests/integration/auth.test.ts`).
- **Requirement IDs covered:** `FR-AUTH-01..04`, `FR-AUTH-07`, `NFR-SEC-02`, `NFR-SEC-03`, `UC-01`.
- **Decisions made:**
  - Session TTL set to 12 hours; `cafeteria_session` cookie uses `HttpOnly`, `SameSite=Lax`, and `Secure` when `NODE_ENV === "production"`.
  - Dropped in-memory login rate limiter (`IMPL-14`); can be added later with a shared store if needed.
- **Open questions / carry-forward notes:**
  - Ready for Task 5 (Authorization and tenant isolation).

### Task 3 — Schema, migrations and seed
- **What was done:**
  - Modeled all 9 SRS tables (`cafeterias`, `users`, `cafeteria_memberships`, `students`, `contracts`, `meal_types`, `contract_meals`, `payments`, `meal_records`) plus `sessions` (`IMPL-02`) in `prisma/schema.prisma` with UUID keys (`Int` for `meal_types`), enums, indexes, and composite FKs (`IMPL-09`).
  - Generated migration `prisma/migrations/20261215202306_init/migration.sql` with raw SQL extensions (`btree_gist`, `pg_trgm`), partial unique index (`meal_records_one_served_per_day_key`), exclusion constraint (`contracts_no_overlapping_active`), check constraints (`end_date >= start_date`, positive amounts, non-empty student name, required void/refund reasons), GIN trigram index (`students_full_name_trgm_idx`), and case-insensitive email unique index (`users_email_lower_key`).
  - Implemented Argon2id password hashing using Node.js 24 native `crypto.argon2Sync` (`src/lib/password.ts`) and idempotent seeding (`prisma/seed-lib.ts`, `prisma/seed.ts`, `prisma/seed-register.mjs`) for the 3 `meal_types`, initial cafeteria (`Africa/Addis_Ababa`, `ETB`), and initial `OWNER` from environment variables.
  - Added `prisma/migrate-test.mjs` (`db:test:migrate`) so `npm run test:integration` deploys migrations to `TEST_DATABASE_URL` before running Vitest integration suites sequentially (`fileParallelism: false`).
  - Added integration tests (`tests/integration/schema-constraints.test.ts`, `tests/integration/seed.test.ts`) and unit tests (`src/lib/password.test.ts`).
- **Requirement IDs covered:** `NFR-MNT-02`, `NFR-MNT-04`, `NFR-MNT-05`, `NFR-SEC-02`, SRS Section 7 & Appendix A, Invariants 4, 6, 7, 10.
- **Decisions made:**
  - Used Node.js 24 native `crypto.argon2Sync` (`argon2id`) and `module.registerHooks` for `prisma/seed.ts` instead of adding extra npm packages.
  - Note: because raw SQL constraints exist in `migration.sql` beyond `schema.prisma` syntax, use `npx prisma migrate deploy` (and `--create-only` + edit when authoring future migrations) rather than bare `prisma migrate dev` drift prompts.
- **Open questions / carry-forward notes:**
  - `SEED_OWNER_EMAIL` and `SEED_OWNER_PASSWORD` in `.env.example` are for local dev only; never use those defaults in production.

### Task 2 — Environment and database connection
- **What was done:**
  - Installed and pinned exact stable versions of `prisma` (`7.10.1`), `@prisma/client` (`7.10.1`), `@prisma/adapter-pg` (`7.10.1`), `pg` (`8.23.1`), `@types/pg` (`8.23.1`), `dotenv` (`18.0.10`), and `decimal.js` (`10.6.0`).
  - Created `docker-compose.yml` with PostgreSQL 17 (`postgres:17`): `db` on `127.0.0.1:5433` with named volume `pgdata_dev`, and `db_test` on `127.0.0.1:5434` with `tmpfs` (and `db:test:reset` script). Host port `5432` is left untouched.
  - Created `.env.example`, `prisma.config.ts`, minimal `prisma/schema.prisma`, and `src/lib/db.ts` (`PrismaPg` + `pg.Pool` singleton + `createDatabaseHandle`).
  - Implemented `src/lib/env.ts` (Zod validation + guard preventing `TEST_DATABASE_URL` from matching `DATABASE_URL`), `src/lib/time.ts` (server-side cafeteria-timezone service date helpers), and `src/lib/money.ts` (`decimal.js` boundary conversion and string-only currency formatting, excluding JS `number` for money).
  - Added unit tests (`src/lib/env.test.ts`, `src/lib/time.test.ts`, `src/lib/money.test.ts`) and PostgreSQL integration test (`tests/integration/db-connection.test.ts`).
  - Updated `vitest.config.mts` (`TZ: "UTC"`), `.github/workflows/ci.yml` (`postgres:17` test service on port `5434`, `TZ: UTC`, integration tests), `.gitignore`, `.prettierignore`, `eslint.config.mjs`, and `docs/DECISIONS.md` (`IMPL-12`).
  - Verified `btree_gist` (1.7) and `pg_trgm` (1.6) extensions can be created in the PostgreSQL 17 Docker image.
- **Requirement IDs covered:** Environment & database foundation (`NFR-COMP-02`, `NFR-COMP-03`, `BR-09`, Invariants 5, 6, 10).
- **Decisions made:**
  - `IMPL-12`: Standardized on PostgreSQL 17 (`postgres:17`) on ports `5433` (dev) and `5434` (test) for managed host compatibility and `btree_gist`/`pg_trgm` support.
- **Open questions / carry-forward notes:**
  - Task 3 will model the full Prisma schema, raw SQL constraints (`btree_gist` exclusion, partial unique index, composite FKs, `pg_trgm` index, check constraints), and idempotent seed.

### Task 1 — Folder structure and tooling
- **What was done:**
  - Created `package.json` and pinned lockfile (`package-lock.json`) with Next.js (`16.5.1`), React (`19.3.1`), Zod (`4.3.6`), Tailwind CSS v4 (`4.3.5` + `@tailwindcss/postcss`), strict TypeScript (`5.9.3`), ESLint (`9.39.5` + `eslint-config-next`), Prettier (`3.8.1`), Vitest (`5.1.2`), and Playwright (`1.59.1`).
  - Configured `tsconfig.json` (`strict: true`, `noUncheckedIndexedAccess: true`), `next.config.ts` (`turbopack.root`), `postcss.config.mjs`, `eslint.config.mjs`, `.prettierrc`, `.prettierignore`, `vitest.config.mts`, `playwright.config.ts` (360x800 mobile Chromium viewport), and `.github/workflows/ci.yml`.
  - Scaffolded the `PLAN.md` folder structure (`prisma/`, `src/app/(auth)/login/`, `src/app/(app)/{meal-check,students,contracts,reports/daily,staff}/`, `src/app/api/health/`, `src/features/*`, `src/components/ui/`, `src/lib/`, `tests/{integration,e2e}/`).
  - Added minimal root page (`src/app/page.tsx`), `/api/health` route (`src/app/api/health/route.ts`), `src/lib/app-info.ts`, unit test (`src/lib/app-info.test.ts`), and mobile E2E smoke test (`tests/e2e/smoke.spec.ts`).
- **Requirement IDs covered:** Tooling & architecture foundation (`NFR-MNT-01`, `NFR-COMP-01`, `NFR-COMP-04`).
- **Decisions made:**
  - Ignored `docs/` in `.prettierignore` so converted SRS tables remain untouched.
  - Used `vitest.config.mts` (native ESM) and `turbopack.root` in `next.config.ts` to eliminate Vite/Turbopack warnings.
- **Open questions / carry-forward notes:**
  - `.github/workflows/ci.yml` currently runs lint, format, typecheck, unit tests, build, and E2E without Postgres; Task 2/3 will add a PostgreSQL service container for integration tests.

### Task 0 — Intake and plan (no application code)
- **What was done:**
  - Read `docs/PLAN.md` (204 lines) and `docs/SRS.md` (`CAF-SRS-001 v1.0`, 754 lines).
  - Verified all SRS requirement IDs (`FR-AUTH-01..07`, `FR-STU-01..07`, `FR-SRCH-01..07`, `FR-CON-01..09`, `FR-PAY-01..09`, `FR-ELG-01..09`, `FR-MEAL-01..08`, `FR-HIST-01..05`, `FR-REP-01..04`, `NFR-PER-01..05`, `NFR-USE-01..05`, `NFR-SEC-01..08`, `NFR-REL-01..06`, `NFR-MNT-01..05`, `NFR-COMP-01..04`, `BR-01..17`, `UC-01..08`, `AT-01..15`, `DEC-01..12` — 150 unique IDs total) and 42 Markdown tables are present in `docs/SRS.md`.
  - Created `AGENTS.md` with architecture, stack rules, working protocol (including explicit verification honesty and no unapproved production deploys/migrations), and the 10 invariants.
  - Created `docs/DECISIONS.md` and recorded Task 0 review decisions (`IMPL-01` through `IMPL-11`) plus the Section 12 stakeholder confirmation tracker (`DEC-01..12`).
  - Created `.gitignore` excluding `.env` files (while allowing `.env.example`), initialized git, and committed the Task 0 documentation baseline.
- **Requirement IDs covered:** Intake review of full `CAF-SRS-001 v1.0` baseline.
- **Decisions made (Task 0 review):**
  - `IMPL-01`: `STAFF` limited to student search, eligibility view, and meal recording; all other actions `OWNER`-only.
  - `IMPL-09`: Add `cafeteria_id` to both `payments` and `meal_records` with composite FKs matching the contract and student cafeteria.
  - `IMPL-10` & `IMPL-05`: Payments default to `PENDING` unless owner ticks "money received" to confirm on entry; `PENDING` can transition to `CONFIRMED` or `FAILED`. `DRAFT`, `ACTIVE`, and `SUSPENDED` contracts accept payments (`CANCELLED` does not). `DRAFT` `total_amount` cannot be edited below `CONFIRMED + PENDING` payments.
  - `IMPL-06`: Add an `OWNER`-only action marking a `CONFIRMED` payment as `REFUNDED` with required reason and confirmation step (no money moved, record retained, served meals unchanged); keep `DEC-10` Pending for owner confirmation.
  - `IMPL-11`: `users.is_active` suffices for V1; app creates one membership per user with no DB constraint blocking future multi-cafeteria memberships.
- **Open questions / carry-forward notes:**
  - All Section 12 items (`DEC-01..12`) remain Pending owner confirmation before launch (tracked in `docs/DECISIONS.md`).
  - Verify managed PostgreSQL provider supports `btree_gist` and `pg_trgm` extensions and sufficient connections for 20+ concurrent requests (Tasks 2, 3, 12, 19).
  - Avoid aggressive mobile keyboard autofocus traps on Task 13's meal-check screen; include `NFR-COMP-01..04` and `BR-12` in Task 18 traceability.

### Task 14: History and voiding (`FR-HIST-01..05; BR-13, 14; NFR-REL-03, 04; UC-07; AT-10`)
- **What was done:**
  - Extended `src/features/meals/schema.ts` (and `schema.test.ts`) with `mealRecordIdSchema`, `voidMealSchema`, `mealHistoryDateSchema`, and `mealHistoryQuerySchema`.
  - Added `src/features/meals/repository.ts` for cafeteria-scoped student and date meal history queries and atomic `SERVED -> VOIDED` transitions (`markMealRecordVoided` with `status: "SERVED"` guard).
  - Extended `src/features/meals/service.ts` with `listStudentMealHistory`, `listDateMealHistory` (defaulting to today in the cafeteria's timezone), and `voidMealRecord` (retains original record, stores `voidedBy`, `voidedAt`, and `voidReason`, rejects double-voiding, and allows replacement meals through `recordMeal`).
  - Added `src/features/meals/actions.ts` (`voidMealAction` with `meals:void` permission check and path revalidation).
  - Added `src/features/meals/components/meal-history-list.tsx`, wired student meal history into `src/app/(app)/students/[id]/page.tsx`, created `src/app/(app)/meals/history/page.tsx` for date-based history, and linked it from `src/app/(app)/reports/daily/page.tsx`.
  - Added PostgreSQL integration tests (`tests/integration/meal-history.test.ts`) and mobile `360×800` Playwright E2E tests (`tests/e2e/meal-history.spec.ts`).
- **Requirement IDs covered:** `FR-HIST-01`, `FR-HIST-02`, `FR-HIST-03`, `FR-HIST-04`, `FR-HIST-05`, `BR-13`, `BR-14`, `NFR-REL-03`, `NFR-REL-04`, `UC-07`, `AT-10`.
- **Decisions made:**
  - Student meal history is embedded on `/students/[id]`, and date-based meal history lives at `/meals/history` (defaulting to today in `ctx.cafeteria.timezone`), both owner-only per `IMPL-01`.
- **Open questions / risks:** None.

### Task 15: Daily reports (`FR-REP-01..04; UC-06; AT-11`)
- **What was done:**
  - Added `src/features/reports/schema.ts` (and `schema.test.ts`), `repository.ts`, and `service.ts` (`getDailyMealReport`) for daily served meal counts (`Breakfast`, `Lunch`, `Dinner`) and paginated served-student lists per meal type.
  - Replaced the placeholder `src/app/(app)/reports/daily/page.tsx` with the live owner-only Daily Reports page: date selector defaulting to today in the cafeteria's timezone, clickable meal-type count tabs (`Breakfast`, `Lunch`, `Dinner`), paginated served-student list excluding `VOIDED` records, and empty state when counts are zero.
  - Added PostgreSQL integration tests (`tests/integration/daily-reports.test.ts`) and mobile `360×800` Playwright E2E tests (`tests/e2e/daily-reports.spec.ts`).
- **Requirement IDs covered:** `FR-REP-01`, `FR-REP-02`, `FR-REP-03`, `FR-REP-04`, `UC-06`, `AT-11`.
- **Decisions made:**
  - Meal type tabs (`Breakfast`, `Lunch`, `Dinner`) filter the paginated served-student list via URL search params (`?serviceDate=YYYY-MM-DD&meal=CODE&page=N`) so reports remain shareable and server-rendered.
- **Open questions / risks:** None.

### Task 16: Staff accounts (`FR-AUTH-06`)
- **What was done:**
  - Added `src/features/staff/schema.ts` (and `schema.test.ts`), `repository.ts`, `service.ts`, and `actions.ts` for listing cafeteria accounts, creating `STAFF` accounts with async Argon2id password hashing, deactivating accounts (and deleting their active sessions immediately), and reactivating accounts.
  - Enforced owner self-lockout prevention (`ConflictError` on self-deactivation or deactivating the last active owner), `STAFF` `ForbiddenError`, and cross-cafeteria `NotFoundError`.
  - Added `src/features/staff/components/staff-create-form.tsx` and `staff-list.tsx` and wired them into `src/app/(app)/staff/page.tsx`.
  - Added PostgreSQL integration tests (`tests/integration/staff.test.ts`) and mobile `360×800` Playwright E2E tests (`tests/e2e/staff.spec.ts`).
- **Requirement IDs covered:** `FR-AUTH-06`.
- **Decisions made:**
  - Deactivating an account sets `users.is_active = false` and deletes all rows in `sessions` for that `userId` inside the same transaction so active sessions terminate immediately.
- **Open questions / risks:** None.

### Task 17: Security and failure review (`NFR-SEC-01..08; SRS 4.4`)
- **What was done:**
  - Audited all API routes (`/api/auth/login`, `/api/auth/logout`, `/api/health`, `/api/meals/record`, `/api/students/search`, `/api/students/[id]/eligibility`), all Server Actions (`students`, `contracts`, `payments`, `meals`, `staff`), and all protected App Router pages against the 10 invariants and `NFR-SEC-01..08`.
  - Added HTTP security headers (`X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, `X-DNS-Prefetch-Control: off`, production `Strict-Transport-Security`) and disabled `X-Powered-By` in `next.config.ts`.
  - Added `src/lib/logger.ts` (and `logger.test.ts`) to log unexpected server errors as structured JSON without secrets, DB URLs, stack traces, or personal data, and wired it into `toSafeErrorResponse`, `login`, and `logout`.
  - Added safe React error boundaries (`src/app/error.tsx` and `src/app/(app)/error.tsx`) so unhandled render errors or `ForbiddenError` never expose stack traces or raw DB errors.
  - Added Playwright security header and API guard tests (`tests/e2e/security.spec.ts`).
- **Requirement IDs covered:** `NFR-SEC-01`, `NFR-SEC-02`, `NFR-SEC-03`, `NFR-SEC-04`, `NFR-SEC-05`, `NFR-SEC-06`, `NFR-SEC-07`, `NFR-SEC-08`, `SRS 4.4`.
- **Audit findings:**
  - All API routes and Server Actions already enforce server-side session + role permission + cafeteria-scoped tenant isolation and CSRF/same-origin checks on state-changing routes.
  - Hardened missing HTTP security headers, added redacting structured error logging, and added safe UI error boundaries. No behavior-changing business-logic defects were found.
- **Open questions / risks:** None.

### Task 18: Acceptance and performance (`AT-01..15; NFR-PER-01, 02`)
- **What was done:**
  - Added `tests/integration/performance.test.ts` to seed 5,000 students with active contracts, meal entitlements, and confirmed payments in PostgreSQL 17 and measure p95 latency for ID search + eligibility (`109.04 ms`) and atomic meal recording (`78.64 ms`).
  - Created `docs/TRACEABILITY.md` mapping every acceptance test (`AT-01..15`), functional requirement (`FR-*`), non-functional requirement (`NFR-*`, including `NFR-COMP-01..04`), and business rule (`BR-01..17`, including `BR-12`) to automated tests and marking target-environment items (`AT-14`, `NFR-PER-01`, `NFR-PER-02`, `NFR-SEC-08`, `NFR-REL-05`) as pending Task 19 production deployment.
- **Requirement IDs covered:** `AT-01..15`, `NFR-PER-01`, `NFR-PER-02`, `NFR-COMP-01..04`, `BR-12`.
- **Open questions / risks:**
  - Production target-environment p95, TLS/HTTPS (`NFR-SEC-08`), and backup/restore (`NFR-REL-05`) remain to be verified after Task 19 deployment.
