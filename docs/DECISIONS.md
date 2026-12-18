# Decisions Log (`docs/DECISIONS.md`)

Records implementation defaults adopted from `docs/PLAN.md`, Task 0 review decisions, and stakeholder confirmations from `docs/SRS.md` Section 12 (`DEC-01`..`DEC-12`).

---

## 1. Implementation Defaults & Task 0 Decisions (Active MVP Baseline)

These decisions govern implementation while remaining easy to adjust if the cafeteria owner changes a policy during stakeholder review.

| ID | Topic | Decision / Active Default | Status | Notes / Where Encoded |
|---|---|---|---|---|
| IMPL-01 | Role permissions (`DEC-06`) | `OWNER` can do everything. `STAFF` can only search students, view eligibility, and record meals. Everything else (student/contract/payment CRUD, meal voiding, daily reports, staff management, payment refunding) is `OWNER`-only. | Confirmed for MVP (pending owner sign-off on `DEC-06`) | Centralized in a single server permission map (Task 5). |
| IMPL-02 | Session storage | Server-side sessions stored in a `sessions` table (addition to the 9 SRS tables) so sign-out and deactivation take effect immediately. Only a cryptographic hash of the session token is stored; `cafeteria_id` is bound to the session on login. | Adopted | Task 3 / Task 4. |
| IMPL-03 | Student number format | Database sequence / identity column (`BIGINT`), formatted as `CAF-000125` (`CAF-` + zero-padded to at least 6 digits). Exact search accepts `CAF-000125`, `000125`, and `125` (case-insensitive prefix). | Adopted | Task 3 / Task 7 / Task 8. |
| IMPL-04 | Contract state transitions | `DRAFT -> ACTIVE`; `ACTIVE <-> SUSPENDED`; `DRAFT`, `ACTIVE`, or `SUSPENDED -> CANCELLED` (final). `"Expired"` is derived from `service_date > end_date`, never stored. Activation does not require payment; serving meals requires full confirmed payment. | Adopted | Task 9 / Task 11. |
| IMPL-05 | Contract editing | Dates, `total_amount`, and included meal types are editable only while the contract is in `DRAFT`. A `DRAFT` contract's `total_amount` cannot be edited below the sum of its `CONFIRMED` + `PENDING` payments. Changes after activation require explicit stakeholder policy. | Confirmed (Task 0 review) | Task 9. |
| IMPL-06 | Refunds & mistaken payments (`DEC-10`) | Add an `OWNER`-only action that marks a `CONFIRMED` payment as `REFUNDED`, with a required reason and a confirmation step, using the existing refund fields (`refunded_at`, `refunded_by`, `refund_reason`). It moves no money, retains the record, excludes `REFUNDED` from confirmed totals, and does not alter meals already served. | Updated (Task 0 review; `DEC-10` remains Pending for owner confirmation) | Task 3 / Task 10. |
| IMPL-07 | Interface language (`DEC-07`) | English only for MVP, with all UI copy centralized in one strings module (`src/lib/strings`) to allow future Afaan Oromo or Amharic localization. | Default (pending owner confirmation) | Task 6+. |
| IMPL-08 | Eligibility check ordering | Authorize user & cafeteria membership first (`PLAN.md` Task 11), then run checks 1–6 of SRS Section 9.2 in order so unauthorized callers never learn whether a student exists. | Adopted | Task 11. |
| IMPL-09 | Tenant scoping on `payments` and `meal_records` | Add `cafeteria_id` directly to both `payments` and `meal_records`, with composite foreign keys so `payments.cafeteria_id` must match the contract's cafeteria and `meal_records.cafeteria_id` must match both the contract's and student's cafeteria. | Confirmed (Task 0 review) | Task 3. |
| IMPL-10 | Payment entry, confirmation & contract eligibility | A newly recorded payment is `PENDING` unless the owner explicitly ticks `"money received"`, which confirms it on entry (`CONFIRMED` with `paid_at` and `received_by` set). `PENDING` payments can later be confirmed (`CONFIRMED`) or marked `FAILED`. `DRAFT`, `ACTIVE`, and `SUSPENDED` contracts accept payments; `CANCELLED` contracts do not. | Confirmed (Task 0 review) | Task 10. |
| IMPL-11 | User activation & cafeteria memberships (`BR-15`) | `users.is_active` is sufficient for V1 account deactivation (no `is_active` column on `cafeteria_memberships`). The application creates one membership per user in V1, without adding a database constraint preventing multiple memberships in the future. | Confirmed (Task 0 review) | Task 3 / Task 4 / Task 16. |
| IMPL-12 | Database engine & local ports | Standardize on **PostgreSQL 17** (`postgres:17` Docker image) because it is widely supported by managed PostgreSQL providers while supporting `btree_gist` and `pg_trgm`. Local Docker maps dev DB (`cafeteria_dev`) to `127.0.0.1:5433` (named volume) and test DB (`cafeteria_test`) to `127.0.0.1:5434` (`tmpfs`), avoiding conflict with host port `5432`. | Confirmed (Task 2) | `docker-compose.yml`, `.env.example`, `.github/workflows/ci.yml`. |
| IMPL-13 | Argon2id password hashing | Use Node.js 24's built-in async `node:crypto` `argon2("argon2id", ...)` (`src/lib/password.ts`) with OWASP-aligned parameters (`19 MiB`, `t=2`, `p=1`, 16-byte random salt) so logins do not block the event loop. No external Argon2 npm package was added. | Updated (Task 4 review) | `src/lib/password.ts`. |
| IMPL-14 | Login rate limiting | Dropped the in-memory login rate limiter by owner decision because in-memory limiting gives weak protection on serverless deployments. Can be added later with a shared store if needed. | Confirmed (Task 4 review) | `src/features/auth/service.ts`. |
| IMPL-15 | Grace period for customized payment timing (DEC-01, Design Review) | OWNER-only grace period allows meals on incomplete payment until a DATE. Schema fields: `grace_until` (DATE, inclusive), `grace_reason` (non-empty TEXT), `grace_set_by` (UUID), `grace_set_at` (TIMESTAMPTZ). Check constraint: all four set together or all null. Eligibility check 4: pass if confirmed >= total OR (grace_until is set AND service_date <= grace_until). UI badge shows "Payment pending, meals allowed until [DATE]" with reason (owner-only). STAFF cannot set/clear grace. Option B (payment schedules) deferred to future work. | Active (Design Review accepted) | Tasks 9 (contract form + badge) and 11 (eligibility logic). Schema migration pending. |

---

## 2. Stakeholder Confirmation Tracker (SRS Section 12)

| SRS ID | Question to Confirm | SRS / MVP Default | Owner Confirmed? |
|---|---|---|---|
| DEC-01 | Must a contract be paid in full before meals, or are partial payments allowed? | Full confirmed payment required (`confirmed_total >= total_amount`). | Pending |
| DEC-02 | Can a student receive each meal type more than once per day? | Once per meal type per cafeteria-local service date. | Pending |
| DEC-03 | Are there defined time windows for breakfast, lunch, and dinner? | No time-window enforcement; staff explicitly select meal type. | Pending |
| DEC-04 | What details are required to register a student besides full name? | Full name required (max 160 chars); phone optional; nothing else. | Pending |
| DEC-05 | Can a student have overlapping active contracts (e.g., separate lunch & dinner contracts)? | Overlapping active contracts prevented; combine meals in one contract. | Pending |
| DEC-06 | Who can record meals and who can correct mistakes / manage records? | `OWNER` everything; `STAFF` search, eligibility, record meals (`IMPL-01`). | Pending |
| DEC-07 | Initial interface language (English, Afaan Oromo, Amharic, or multi)? | English initially (`IMPL-07`). | Pending |
| DEC-08 | Daily summary contents: counts only, served-student lists, or both? | Both counts and served-student lists (owner-only per `IMPL-01`). | Pending |
| DEC-09 | Should a student ID be printed/sent, and should QR scanning be added later? | Human-readable generated ID; QR deferred. | Pending |
| DEC-10 | Policy for refunds, cancelled contracts, and mistaken confirmed payments? | `OWNER`-only `CONFIRMED -> REFUNDED` action with reason & confirmation (`IMPL-06`); full business policy still needs owner confirmation. | Pending |
| DEC-11 | Expected number of staff accounts and concurrent devices during rush hour? | Not fixed; verify and load-test before launch (Task 18). | Pending |
| DEC-12 | Required backup frequency and retention period? | Managed DB backup + tested restore required before launch (Task 19). | Pending |
