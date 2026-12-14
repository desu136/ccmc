# AGENTS.md — Standing Rules

This file holds the standing rules for every engineering session on the **Cafeteria Contract and Meal Management System (CAF-SRS-001 v1.0)**.

## Source of Truth

- Functional & non-functional specification: `docs/SRS.md`
- Implementation plan & task sequence: `docs/PLAN.md`
- Current state & handoff notes: `docs/PROGRESS.md`
- Defaults & stakeholder confirmations: `docs/DECISIONS.md`

If `docs/PLAN.md` and `docs/SRS.md` conflict, or `docs/SRS.md` is ambiguous or silent on something affecting behavior, data, or security, **stop and ask the user**. Do not invent business rules.

## Working Protocol

Execute **one task at a time**, in the exact order in `docs/PLAN.md`:

1. Read `AGENTS.md`, `docs/PROGRESS.md`, the current task in `docs/PLAN.md`, and only the `docs/SRS.md` sections for its requirement IDs.
2. State a short plan: files to create or change, and any questions.
3. Implement only the current task. Do not build ahead or refactor unrelated code.
4. Write tests alongside the code (unit tests next to the code they test; integration and E2E tests in `tests/`).
5. Run format, lint, typecheck, tests, and (from Task 1 onward) build. Fix all failures. Never skip, delete, or weaken a test to make it pass.
6. Update `docs/PROGRESS.md` with what was done, requirement IDs covered, decisions made, and open questions.
7. Make one commit (e.g., `feat(payments): record installments [FR-PAY-01..09]`).
8. Report using the required format (`Done`, `Requirements`, `Verification`, `Check it yourself`, `Open questions or risks`), then **stop** and wait for `"next"`.
   - If you could not run or verify something, say so. Never report a check as passing unless you ran it.
   - Never deploy to production or run migrations on it without my explicit approval.

## Architecture & Stack Rules

- **Stack:** Next.js (App Router, Node.js runtime), TypeScript (`strict: true`), Tailwind CSS, Prisma ORM, PostgreSQL, Zod (server-side validation), Vitest (unit & integration), Playwright (E2E).
- **One-way dependency flow:** `UI -> server actions / route handlers -> services -> repositories -> Prisma`.
- **Components:** Server Components by default; Client Components only where interaction requires them.
- **Separation:** Keep business rules out of React components and route files.
- **Dependencies:** Ask the user before adding any dependency not listed in `docs/PLAN.md`, and explain why it is needed.
- **Testing:** Integration tests must run against a real PostgreSQL database—never a mock or SQLite.
- **Versions:** Follow official documentation for the installed Next.js and Prisma versions; pin versions with a lockfile.

## Non-Negotiable Invariants

1. **Server-side auth & authz:** Every protected read and write checks, on the server: a valid session, an active user, a cafeteria membership, and the role permission. Never take `cafeteria_id`, user ID, or role from the client.
2. **Tenant isolation:** Every tenant query is scoped by the session's cafeteria. A record from another cafeteria behaves as "not found".
3. **Server-side eligibility:** Eligibility is decided only on the server and rechecked inside the meal-recording transaction. The UI only displays it.
4. **Database integrity:** The database itself prevents duplicate served meals and overlapping active contracts.
5. **Server clock & explicit meal selection:** The service date is computed on the server from the cafeteria's timezone. Never use the device clock, and never derive the meal type from the time of day.
6. **Decimal money & derived payment state:** Money is `NUMERIC(12,2)` / `Decimal` from database to UI—never a floating-point number. There is no stored `is_paid` flag.
7. **No hard deletes:** Students, contracts, payments, and meal records are never hard-deleted.
8. **No optimistic meal commits:** Never show a meal as served until the server confirms the commit. No optimistic updates for meals.
9. **Safe errors & privacy:** No secrets, password hashes, stack traces, or raw database errors reach the client.
10. **Cafeteria-level config:** Timezone and currency come from the `cafeterias` record, not from hardcoded constants in application logic.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
