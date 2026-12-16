# Cafeteria Contract & Meal Management System (`CAF-SRS-001 v1.0`)

A mobile-first web application for university and campus cafeterias to manage prepaid student meal contracts, installment payments, rush-hour meal verification, meal voiding/history, daily meal reports, and staff accounts.

## Features

- **Rush-Hour Meal Check (`/meal-check`)**: Mobile-first (`360px+`) student ID (`CAF-XXXX`) or partial-name search, live server-side eligibility check, and explicit `Breakfast` / `Lunch` / `Dinner` recording with no optimistic commits and safe lost-connection handling.
- **Role-Based Access & Multi-Tenant Isolation**:
  - `STAFF` can search students, view eligibility, and record meals.
  - `OWNER` manages students (`/students`), contracts (`/contracts`), payments, meal history & voiding (`/meals/history`), daily reports (`/reports/daily`), and staff accounts (`/staff`).
  - All data is strictly scoped by the authenticated user's cafeteria membership.
- **Contracts & Exact Decimal Payments**: Overlapping `ACTIVE` contracts per student are prevented at the PostgreSQL level (`EXCLUDE USING gist`). Payments use `NUMERIC(12,2)` / `decimal.js`, support `PENDING` / `CONFIRMED` / `FAILED` / `REFUNDED`, and derive contract payment status dynamically.
- **Timezone-Aware Service Dates**: Service dates and daily reports are computed on the server in the cafeteria's configured IANA timezone (default `Africa/Addis_Ababa`), never from the client clock.
- **Auditability & Soft History**: Students, contracts, payments, and meal records are never hard-deleted; voided meals store the voiding user, timestamp, and required reason, and are excluded from daily totals.

## Tech Stack

- **Framework**: Next.js 16 (App Router, Node.js runtime), React 19, TypeScript (`strict: true`), Tailwind CSS 4
- **Database**: PostgreSQL 17 with `btree_gist` and `pg_trgm` extensions, Prisma ORM (`@prisma/adapter-pg`)
- **Validation & Money**: Zod, `decimal.js`
- **Auth**: Server-side opaque session tokens (SHA-256 hashed in DB), async Argon2id password hashing (`node:crypto`), `HttpOnly` / `SameSite=Lax` cookies, same-origin CSRF checks
- **Testing**: Vitest (unit & real PostgreSQL integration), Playwright (mobile `360×800` E2E)

## Local Development Setup

### Prerequisites

- Node.js 24+ (or LTS with native `crypto.argon2`)
- Docker Desktop (for PostgreSQL 17 containers)

### 1. Install dependencies and configure environment

```bash
npm install
cp .env.example .env
```

`.env.example` maps the Docker databases to ports **`5433`** (development) and **`5434`** (isolated test database with `tmpfs`) so it does not collide with any host PostgreSQL on `5432`.

### 2. Start PostgreSQL 17, migrate, and seed

```bash
npm run db:up
npm run db:generate
npm run db:migrate:deploy
npm run db:seed
```

The seed script creates the initial meal types (`BREAKFAST`, `LUNCH`, `DINNER`), cafeteria (`SEED_CAFETERIA_NAME`), and owner account (`SEED_OWNER_EMAIL` / `SEED_OWNER_PASSWORD` from `.env`).

### 3. Start the development server

```bash
npm run dev
```

Open `http://localhost:3000` (redirects to `/login`, then `/meal-check` after sign-in).

## Scripts & Verification

| Script                     | Description                                                     |
| -------------------------- | --------------------------------------------------------------- |
| `npm run format:check`     | Check Prettier formatting                                       |
| `npm run lint`             | Run ESLint                                                      |
| `npm run typecheck`        | Run `tsc --noEmit`                                              |
| `npm run test:unit`        | Run unit tests (`src/`)                                         |
| `npm run test:integration` | Migrate `db_test` (`5434`) and run PostgreSQL integration tests |
| `npm run build`            | Run production Next.js build                                    |
| `npm run test:e2e`         | Run mobile Chromium Playwright E2E suite (port `3100`)          |
| `npm run db:test:reset`    | Recreate the clean `tmpfs` test database container              |

## Architecture & Documentation

Dependency flow is strictly one-way: `UI -> server actions / route handlers -> services -> repositories -> Prisma`.

- [System Requirements Specification (`docs/SRS.md`)](docs/SRS.md)
- [Implementation Plan (`docs/PLAN.md`)](docs/PLAN.md)
- [Implementation Decisions (`docs/DECISIONS.md`)](docs/DECISIONS.md)
- [Traceability & Performance Matrix (`docs/TRACEABILITY.md`)](docs/TRACEABILITY.md)
- [Session Progress Log (`docs/PROGRESS.md`)](docs/PROGRESS.md)
