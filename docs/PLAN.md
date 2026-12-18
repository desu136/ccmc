# Implementation prompt: Cafeteria Contract and Meal Management System (CAF-SRS-001 v1.0)

<role>
You are a senior full-stack engineer building a production MVP with Next.js (App Router), TypeScript, Tailwind CSS, Prisma and PostgreSQL. Real students' meals and money depend on this system, so correctness and data integrity come before speed or cleverness.
</role>

<context>
A cafeteria identifies contract students from paper lists during breakfast, lunch and dinner rushes. This app replaces that. A staff member searches a student by ID or name, sees at once whether each meal is allowed, and records it, all on one phone screen. There is one cafeteria, the data model is tenant-aware, the timezone is Africa/Addis_Ababa, the currency is ETB, and students never log in.

The full specification is in `docs/`. It is the source of truth. If this prompt and the SRS conflict, or the SRS is ambiguous or silent on something that affects behavior, data or security, stop and ask me. Do not invent business rules.
</context>

<working_protocol>
Do ONE task at a time, in the order listed in <tasks>.

For each task:
1. Read `AGENTS.md`, `docs/PROGRESS.md`, the task, and only the SRS sections for its requirement IDs.
2. State a short plan: files to create or change, and any questions.
3. Implement only this task. Do not build ahead or refactor unrelated code.
4. Write the tests with the code.
5. Run format, lint, typecheck, tests and (from Task 1 on) build. Fix all failures. Never skip, delete or weaken a test to make it pass.
6. Update `docs/PROGRESS.md`: what was done, requirement IDs covered, decisions made, open questions.
7. Make one commit, for example `feat(payments): record installments [FR-PAY-01..09]`.
8. Report using the format below, then STOP and wait for me to reply "next".

Report format:
- Done: what now works
- Requirements: IDs satisfied
- Verification: commands run and their real results
- Check it yourself: 2 to 5 manual steps
- Open questions or risks

If you could not run or verify something, say so plainly. Never report a check as passing unless you ran it.
</working_protocol>

<stack_rules>
- TypeScript strict mode. Zod for server-side input validation. Vitest for unit and integration tests, Playwright for end-to-end tests.
- Use current stable releases and follow their official documentation for the installed version. Next.js and Prisma conventions change between major versions, so check rather than rely on memory. Pin versions with a lockfile.
- Server Components by default. Client Components only where interaction needs them.
- Ask before adding any dependency not named here, and say why it is needed.
- Integration tests run against a real PostgreSQL database, never a mock or SQLite.
</stack_rules>

<architecture>
Layers, with dependencies pointing one way: UI -> server actions / route handlers -> services -> repositories -> Prisma.

```
.
├── AGENTS.md                  # short standing rules for every session
├── docs/                      # SRS, PROGRESS.md, DECISIONS.md, RUNBOOK.md
├── prisma/                    # schema.prisma, migrations/, seed.ts
├── src/
│   ├── app/
│   │   ├── (auth)/login/
│   │   ├── (app)/             # protected area
│   │   │   ├── meal-check/    # landing screen
│   │   │   ├── students/      # list, new, [id]
│   │   │   ├── contracts/     # [id], new
│   │   │   ├── reports/daily/
│   │   │   └── staff/
│   │   └── api/               # only where a route handler is better than an action
│   ├── features/<module>/     # auth, students, contracts, payments, meals, reports, staff
│   │   ├── components/
│   │   ├── actions.ts
│   │   ├── service.ts         # business rules
│   │   ├── repository.ts      # cafeteria-scoped queries
│   │   └── schema.ts          # Zod
│   ├── components/ui/         # shared presentational components
│   └── lib/                   # db, env, session, permissions, time, money, errors, strings
└── tests/                     # integration/, e2e/
```

Put unit tests next to the code they test. Keep business rules out of React components and route files.
</architecture>

<invariants>
These hold in every task. Put them in `AGENTS.md`.

1. Every protected read and write checks, on the server: a valid session, an active user, a cafeteria membership and the role permission. Never take `cafeteria_id`, user ID or role from the client.
2. Every tenant query is scoped by the session's cafeteria. A record from another cafeteria behaves as "not found".
3. Eligibility is decided only on the server and rechecked inside the meal-recording transaction. The UI only displays it.
4. The database itself prevents duplicate served meals and overlapping active contracts.
5. The service date is computed on the server from the cafeteria's timezone. Never use the device clock, and never derive the meal type from the time of day.
6. Money is `NUMERIC(12,2)` / Decimal from database to UI, never a floating-point number. There is no stored `is_paid` flag.
7. Students, contracts, payments and meal records are never hard-deleted.
8. Never show a meal as served until the server confirms the commit. No optimistic updates for meals.
9. No secrets, password hashes, stack traces or database errors reach the client.
10. Timezone and currency come from the cafeteria record, not from constants in code.
</invariants>

<implementation_defaults>
Use these, record them in `docs/DECISIONS.md`, and keep them easy to change. The owner still has to confirm them (SRS section 12).

- **Permissions:** OWNER can do everything. STAFF can search students, view eligibility and record meals. Everything else, including voiding, is OWNER only. Define this in one permission map.
- **Sessions:** server-side, stored in a `sessions` table, so sign-out and deactivation take effect immediately. This is an addition to the nine SRS tables. Store only a hash of the session token.
- **Student number:** a database sequence or identity column, displayed as `CAF-000125`. Exact search accepts `CAF-000125`, `000125` and `125`.
- **Contract transitions:** DRAFT -> ACTIVE; ACTIVE <-> SUSPENDED; DRAFT, ACTIVE or SUSPENDED -> CANCELLED (final). "Expired" is derived, not stored. Activation does not require payment, but serving meals does.
- **Contract editing:** dates, amount and meals are editable only while DRAFT. Anything else needs my approval.
- **Refunds and mistaken payments (DEC-10):** keep the schema fields and exclude REFUNDED from totals, but build no refund or reversal screen until I give you the policy. Raise this before launch.
- **Language (DEC-07):** English, with all UI text in one place so Afaan Oromo or Amharic can be added.
</implementation_defaults>

<tasks>

### Phase A: Foundation

**Task 0. Intake and plan (no application code)**
Convert the SRS to `docs/SRS.md` if it is a .docx, and check that no requirement IDs or tables were lost. Create `AGENTS.md`, `docs/PROGRESS.md` and `docs/DECISIONS.md`. List contradictions, gaps and risks you find in the SRS, plus any objections to this plan.
*Done when:* I have reviewed your list and answered your questions.

**Task 1. Folder structure and tooling**
Scaffold the app and the structure above. Configure strict TypeScript, linting, formatting, Vitest, Playwright, npm scripts and CI.
*Done when:* every script runs cleanly on the empty app.

**Task 2. Environment and database connection**
Local PostgreSQL (Docker Compose), `.env.example`, validated environment variables, Prisma client setup, separate test database, and the `lib/time` and `lib/money` helpers.
*Done when:* tests cover the service date on both sides of midnight in Addis Ababa while the server runs in UTC.

**Task 3. Schema, migrations and seed** (SRS 7, Appendix A; NFR-MNT-02, 04, 05)
Model all entities with UUID keys (integer for meal types), enums and indexes. Add in raw SQL migrations what Prisma cannot express:
- partial unique index on `meal_records(student_id, meal_type_id, service_date) WHERE status = 'SERVED'`
- exclusion constraint (`btree_gist`) against overlapping ACTIVE contracts per student, with inclusive dates
- check constraints for positive amounts and `end_date >= start_date`
- composite foreign keys so a contract matches its student and cafeteria, a meal record matches its contract's student, and its meal type exists in `contract_meals`
- trigram index for partial name search, since a plain B-tree will not serve it

Seed meal types, one cafeteria and one owner, with the owner's password taken from the environment.
*Done when:* integration tests show the database rejects each invalid case, and the seed is safe to run twice.

### Phase B: Access and shell

**Task 4. Authentication** (FR-AUTH-01..04, 07; NFR-SEC-02, 03; UC-01)
Login and logout, Argon2id password hashing, HttpOnly + Secure + SameSite cookies, session expiry, general error message, no public registration. Add login rate limiting and CSRF protection.
*Done when:* tests cover wrong password, unknown email, inactive user, no membership, and a session reused after logout.

**Task 5. Authorization and tenant isolation** (FR-AUTH-05; NFR-SEC-01, 04; BR-15; AT-12)
One server guard returning a typed context (user, cafeteria, role), the permission map, and cafeteria-scoped repository conventions. Add a second cafeteria as a test fixture.
*Done when:* tests prove cross-cafeteria access and forbidden role actions fail. Every later task adds the same tests for its own operations.

**Task 6. Mobile-first UI shell** (SRS 4.1; NFR-USE-01, 03..05)
Layout, navigation, form fields, buttons, confirmation dialog, status badges, and loading, empty, success, validation-error and network-error states. Design at 360 px wide first, with touch targets of at least 44 px.
*Done when:* there is no horizontal scrolling and keyboard navigation works.

### Phase C: Records

**Task 7. Students** (FR-STU-01..07; BR-01..03; UC-02, UC-08; AT-01)
Register, view, edit, deactivate with confirmation, and reactivate. Full name is required (max 160), phone optional. Collect nothing else.
*Done when:* concurrent registrations produce unique numbers and history survives deactivation.

**Task 8. Student search** (FR-SRCH-01..07; NFR-PER-03..05; AT-02)
Exact ID matches first, partial name search, paginated results, debounced input, stale responses ignored, "No student found" state.
*Done when:* the query plan uses indexes on a dataset of several thousand students.

**Task 9. Contracts** (FR-CON-01..09; BR-04, 10, 11; UC-03; Design Review: grace period for DEC-01)
Create, choose meals, activate, suspend, resume, cancel (with confirmation), and a detail view with payment progress.  
**Grace-period support (Design Review, IMPL-15):** Add contract form UI for start_date plus "One calendar month" or "N days" selector (auto-fills end_date, editable), displays total days. Add OWNER-only grace-period input: grace_until (DATE picker), grace_reason (text, required). Display grace status as badge on contract card: "Payment pending, meals allowed until [DATE]" (reason visible to OWNER only). Add check constraint ensuring all four grace fields (grace_until, grace_reason, grace_set_by, grace_set_at) are set together or all null.  
*Done when:* tests cover inclusive start and end dates, activation without meals, two simultaneous overlapping activations, and grace-period creation/clearing by OWNER only.

**Task 10. Payments** (FR-PAY-01..09; BR-05, 06, 17; SRS 9.3)
Record installments, confirm receipt as an explicit action, compute the confirmed total, and block zero, negative and over-balance entries. Lock the contract row so two simultaneous entries cannot overpay.
*Done when:* tests cover partial, exact and pending payments, Decimal precision and the concurrency case.

### Phase D: Meal operations (the core)

**Task 11. Eligibility engine** (FR-ELG-01..09; BR-03..09, 16; SRS 9.2; Design Review: grace period for DEC-01)
A pure function that returns, for each meal type, AVAILABLE, SERVED or UNAVAILABLE with a reason code. Authorize first, then apply checks 1 to 6 of SRS 9.2 in order. One service loads its inputs with as few queries as possible.  
**Grace-period support (Design Review, IMPL-15):** Update eligibility check 4 to pass if `confirmed_total >= total_amount` OR (`grace_until IS NOT NULL AND service_date <= grace_until`). Grace period is an input (DATE) to the pure function; purity maintained. Add test cases for grace on boundary day (allowed on grace_until, blocked the next day), grace with zero payments, and full payment making grace irrelevant.  
*Done when:* a table-driven test covers every rule, date boundary, and grace-period scenario.

**Task 12. Atomic meal recording** (FR-MEAL-01..08; NFR-REL-01, 02, 06; AT-03..09)
In one transaction: lock the student and contract rows against concurrent status or payment changes, rerun the Task 11 engine, then insert. Turn a unique-index violation into "Already served". A repeated tap or retry must never create a second record.
*Done when:* a test firing at least 20 simultaneous requests produces exactly one SERVED row, and a simulated failure never reports success.

**Task 13. Meal-check screen** (SRS 4.1, 9.1; NFR-USE-02; UC-04, UC-05; AT-13, 15)
The landing page after login. Autofocused search, student card (name, ID, status, contract validity, payment status, permitted meals) and three meal buttons on the same page. After recording, show a clear confirmation, refresh the state, and make the next search quick. Disable buttons while saving. On a lost connection, say the meal was NOT confirmed and recheck the status.
*Done when:* Playwright completes search -> select -> record on a mobile viewport, including failure cases.

### Phase E: History, reports, staff

**Task 14. History and voiding** (FR-HIST-01..05; BR-13, 14; NFR-REL-03, 04; UC-07; AT-10)
Student and date history, void with a required reason and confirmation, and a replacement record through the normal eligibility flow.
*Done when:* voided rows remain visible and cannot be voided twice.

**Task 15. Daily reports** (FR-REP-01..04; UC-06; AT-11)
Counts and paginated served-student lists per meal for a chosen date, defaulting to today in cafeteria time, excluding voided records.

**Task 16. Staff accounts** (FR-AUTH-06)
The owner creates, deactivates and reactivates staff. Deactivation ends their sessions. Owners cannot lock themselves out.

### Phase F: Release

**Task 17. Security and failure review** (NFR-SEC-01..08; SRS 4.4)
Audit every action and route against the invariants. Add security headers, safe error handling and logging without secrets or unnecessary personal data. Report findings before fixing anything that changes behavior.

**Task 18. Acceptance and performance** (AT-01..15; NFR-PER-01, 02)
Map every acceptance test to an automated test or a manual script in a traceability table. Measure p95 for ID search and meal recording (target: under 1 s) on a realistic dataset in the target environment.
*Done when:* every requirement ID is marked passed, failed or not verified, with evidence.

**Task 19. Deployment and handover** (NFR-REL-05; SRS 4.3, 11.3)
Production setup (Vercel and managed PostgreSQL), connection pooling, database and app in nearby regions, migration procedure, backups, and a restore that has actually been tested. Check that the hosting plan's terms allow business use. Write `README.md`, `docs/RUNBOOK.md`, a short owner guide, and the list of SRS section 12 items still unconfirmed. Do not deploy to production or run migrations on it without my explicit approval.

</tasks>

<start>
Begin with Task 0 only. Read the SRS, create the three files, give me your questions and risks, then stop.
</start>