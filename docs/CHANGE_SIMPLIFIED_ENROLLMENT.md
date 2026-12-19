# Change Request: Simplified Enrollment (Analysis)

**Date:** 2026-12-19  
**Status:** Analysis only. No code changes until approval.

---

## Overview

Simplify the enrollment flow so owners register, contract, and collect payment in **one form**, creating the contract as **immediately ACTIVE**. This reduces friction and UI steps.

**Key goals:**
- Single-step enrollment (student + contract + payment)
- Contracts created ACTIVE, never shown as DRAFT in UI
- Payment confirmed immediately upon entry
- Clear derived status badges everywhere (Paid, Payment due, Grace until [date], Expired, Suspended, Cancelled)
- Risk: transaction atomicity, overlap constraint failures, double-submit protection

---

## Proposed User Flows

### Flow 1: New Student Enrollment (Entry Page `/students/enroll` or moved to `/students/new`)

**Form:**
- Student name (required, max 160)
- Student phone (optional)
- Contract start date (required, default today in cafeteria timezone)
- Contract duration selector: "One calendar month" or "N days" (default "One calendar month")
- Contract end date (auto-filled and editable)
- Total contract amount (required, >= 0.01)
- Meals (required, at least one: Breakfast, Lunch, Dinner checkboxes)
- Payment received now (optional amount, default 0)

**On submit (single server action):**
1. Validate all inputs via Zod
2. In a single Prisma transaction:
   - Create student (or fail if phone exists? TBD - check current validation)
   - Create contract as ACTIVE (not DRAFT)
   - If payment amount > 0: create Payment with status=CONFIRMED
   - If payment amount = 0: skip payment row (no PENDING rows)
3. If overlap constraint (`btree_gist`) fails mid-transaction:
   - Rollback entire transaction
   - Return friendly error: "An active contract already exists for this date range"
4. Success: redirect to contract detail page or enroll confirmation

**UI changes:**
- Rename `/students/new` to `/students/enroll` OR keep `/students/new` and modify form to include contract + payment
- Show clear section headers: "Student details", "Contract details", "Initial payment"
- Disable submit button while saving (prevent double-submit)
- Show loading state

---

### Flow 2: New Contract on Existing Student (`/students/[id]/new-contract`)

**Form:** Same as Flow 1 but without student name/phone.

**On submit:**
1. Validate contract inputs
2. Check if student has overlapping ACTIVE/SUSPENDED contract
   - If yes: show friendly error without database error leaking
   - If no: proceed with transaction
3. Create contract as ACTIVE
4. If payment > 0: create Payment with status=CONFIRMED
5. Success: show confirmation or stay on student detail page

---

### Flow 3: Renew Contract (`/students/[id]/renew`)

**Form:** Pre-filled with:
- Meals from most recent contract
- Amount from most recent contract
- Start date = most recent contract's end_date + 1 day
- Duration: same as most recent contract
- End date: auto-calculated

**Validations:**
- Check if renewal start date overlaps with any active/suspended contract
  - If yes: show error "Cannot renew: an active contract overlaps"
- Prevent self-overlap

**On submit:** Same transaction as Flow 2

---

### Flow 4: Add Payment to Existing Contract (`/contracts/[id]` or modal)

**Form:**
- Amount (required, > 0, doesn't exceed remaining balance)
- Confirmation dialog: "Add payment of X ETB?"

**On submit (server action):**
1. Acquire `SELECT ... FOR UPDATE` lock on contract row
2. Recompute confirmed + pending totals
3. If amount would overpay: reject with "Amount exceeds remaining balance: Y ETB"
4. Create Payment with status=CONFIRMED (confirmed immediately, no PENDING state shown to owner)
5. Release lock and return success

**UI:**
- Payment is confirmed immediately after submission
- No separate "Confirm payment" button
- Show "Payment added" toast
- Refresh contract detail to show updated payment progress

---

## Schema Changes

### Question 1: Keep or Remove DRAFT Status?

**Current:** `ContractStatus` enum has `[DRAFT, ACTIVE, SUSPENDED, CANCELLED]`

**Decision needed:**
- **Option A (Recommended):** Keep DRAFT in schema; never use it in new code. Existing DRAFT contracts remain in database (they won't be queried by new code). Migration: none required.
  - Pro: Safe, no migration risk
  - Con: Dead code in schema
  
- **Option B:** Remove DRAFT from enum. Requires migration to convert any existing DRAFT → ACTIVE (or error if rows exist).
  - Pro: Cleaner schema
  - Con: Risky if existing DRAFT contracts exist

**Recommendation:** Use Option A for safety.

---

### Question 2: Payment Status Simplification

**Current:** `PaymentStatus` enum has `[PENDING, CONFIRMED, FAILED, REFUNDED]`

**Change:** 
- Remove the PENDING → CONFIRMED confirmation step from the main UI
- Keep enum values in schema (don't migrate)
- New payments created with status=CONFIRMED directly
- PENDING state only used if owner requests delayed-confirmation feature later

**Migration:** None. Keep schema as-is; just don't create PENDING rows.

---

### Question 3: Grace Period Fields

**Current (from IMPL-15):** No grace fields yet in schema (design-only).

**No change:** Grace period design remains as-is. Added on top of new simplified enrollment.

**Future work:** When grace period is implemented, it will work with ACTIVE contracts created by this flow.

---

## Files That Change

### Actions (Server)

| File | Change | Reason |
|------|--------|--------|
| `src/features/students/actions.ts` | Add `enrollStudentWithContractAction` | New atomic server action for enrollment |
| `src/features/contracts/actions.ts` | Add `createActiveContractAction` | Create contract directly as ACTIVE |
| `src/features/payments/actions.ts` | Modify `recordPaymentAction` to confirm immediately | No PENDING state shown to owner |

### Services (Business Logic)

| File | Change | Reason |
|------|--------|--------|
| `src/features/students/service.ts` | Add `enrollStudentWithContract(...)` | Atomic transaction: student + contract + payment |
| `src/features/contracts/service.ts` | Add `createActiveContract(...)` | Bypass DRAFT, create ACTIVE directly |
| `src/features/contracts/service.ts` | Modify `editDraftContract` → reject if any meal served | New constraint |
| `src/features/payments/service.ts` | Modify `recordPayment` to skip PENDING state | Confirm on creation |

### Repositories (Queries)

| File | Change | Reason |
|------|--------|--------|
| `src/features/contracts/repository.ts` | Add helper to check if any meal served on contract | Support edit restriction |
| `src/features/contracts/repository.ts` | Add helper to check overlap before creation | Provide friendly error |

### Pages (UI)

| File | Change | Reason |
|------|--------|--------|
| `src/app/(app)/students/new/page.tsx` | Extend to include contract + payment form | Unified enrollment |
| `src/app/(app)/students/[id]/page.tsx` | Add "New contract" button linking to `/students/[id]/new-contract` | Flow 2 entry |
| `src/app/(app)/students/[id]/page.tsx` | Add "Renew contract" button (if active/suspended contract exists) | Flow 3 entry |
| `src/app/(app)/contracts/[id]/page.tsx` | Modify to show ACTIVE-only actions (suspend, resume, cancel) | DRAFT never shown |
| `src/app/(app)/contracts/[id]/page.tsx` | Add "Add payment" form/modal | Flow 4 entry |
| `src/app/(app)/contracts/[id]/page.tsx` | Show unified status badge: Paid / Payment due X ETB / Grace until [date] / Expired / Suspended / Cancelled | Single derived badge |

### Components (UI)

| File | Change | Reason |
|------|--------|--------|
| `src/features/students/components/student-form.tsx` | Extend to include contract + payment fields | Unified form |
| `src/features/contracts/components/contract-form.tsx` | New component for standalone contract form (Flows 2, 3) | Reusable contract form |
| `src/features/contracts/components/contract-status-badge.tsx` | New component for unified derived status | Single badge logic |
| `src/features/payments/components/payment-form.tsx` | Modify to show amount only, confirm immediately | Simplified payment entry |

### Schemas (Validation)

| File | Change | Reason |
|------|--------|--------|
| `src/features/students/schema.ts` | Add `enrollStudentWithContractSchema` | Zod validation for atomic action |
| `src/features/contracts/schema.ts` | Add `createActiveContractSchema` | Zod validation |
| `src/features/payments/schema.ts` | Modify to remove PENDING state option | Payments confirmed on creation |

### Tests

| File | Change | Reason |
|------|--------|--------|
| `tests/integration/contracts.test.ts` | Add test: "Create contract as ACTIVE directly (no DRAFT shown)" | Verify new flow |
| `tests/integration/contracts.test.ts` | Add test: "Reject if overlap detected mid-transaction" | Error handling |
| `tests/integration/contracts.test.ts` | Add test: "Reject edit if any meal served on contract" | New constraint |
| `tests/integration/contracts.test.ts` | Modify: "Activate contract" test → remove (DRAFT → ACTIVE no longer in flow) | Existing test for removed flow |
| `tests/integration/meal-recording.test.ts` | Add test: "ACTIVE contract (never DRAFT) allows meal recording" | Verify atomicity |
| `tests/integration/payments.test.ts` | Add test: "Payment created with status=CONFIRMED directly (no PENDING)" | Verify simplified payment |
| `tests/integration/students.test.ts` | Add test: "Enroll student with contract and payment atomically" | Integration test |
| `src/features/contracts/rules.test.ts` | Update or remove tests for DRAFT state transitions | DRAFT no longer used |

---

## Schema Migrations

### No schema changes required.

**Reason:** 
- DRAFT status kept in enum (unused, harmless)
- PENDING payment status kept in enum (unused, harmless)
- Grace fields (IMPL-15) will be added in a future migration
- Existing DRAFT contracts remain in database (ignored by new code)
- Existing PENDING payments remain in database (ignored by new code)

**Future migration (if needed):** When cleaning up, add a migration to archive or delete old DRAFT contracts if the owner confirms.

---

## Risk Analysis

### 1. Transaction Atomicity

**Risk:** Overlap constraint (`btree_gist`) fails mid-transaction after student is created.
- Student created ✓
- Contract creation fails due to overlap ✗
- Rollback triggered
- Result: Orphaned student (no contract)

**Mitigation:**
- Use Prisma `$transaction()` to wrap all three creates (student, contract, payment)
- Prisma rolls back entire transaction on error
- Return friendly error to owner: "Failed to create contract. Date range overlaps with existing contract. Student was not created."
- Test this scenario explicitly

### 2. Double-Submit

**Risk:** Owner clicks "Enroll" twice, creating two contracts.

**Mitigation:**
- Disable submit button while saving (UI-level)
- Add server-side idempotency key (optional, complex)
- For now: UI button disabled + clear loading state

### 3. Orphaned Records

**Risk:** Student created but contract fails (checked in Atomicity mitigation above).

**Mitigation:** Prisma transaction handles this. If any step fails, entire transaction rolls back.

### 4. STAFF Permissions

**Risk:** STAFF somehow access enrollment action.

**Mitigation:**
- All actions check `requireApiSession("students:write")` and `requireApiSession("contracts:write")`
- Existing permission map limits STAFF to `students:search`, `eligibility:read`, `meals:record`
- Enrollment actions are OWNER-only
- Test: STAFF cannot call `enrollStudentWithContractAction`

### 5. Cross-Cafeteria Safety

**Risk:** Owner from Cafeteria A creates student/contract in Cafeteria B.

**Mitigation:**
- All service functions receive `ctx.cafeteriaId` from `requireApiSession(...)`
- Student created in `ctx.cafeteriaId`
- Contract created in `ctx.cafeteriaId`
- Payment created in `ctx.cafeteriaId`
- Existing tests in `tests/integration/authorization.test.ts` cover cross-cafeteria denial
- Add specific test: "Owner A cannot enroll in Cafeteria B"

### 6. Overlap Constraint Failure Message

**Risk:** Raw database error leaks to owner.

**Mitigation:**
- Catch Prisma error code `P2002` (unique/exclusion constraint violation)
- Map to friendly `ConflictError("An active contract already overlaps this date range")`
- Existing error handling in `src/lib/errors.ts` supports this

### 7. Grace Period Interaction

**Risk:** Simplified enrollment disables grace period functionality.

**Mitigation:** Grace period is orthogonal. It applies to ACTIVE contracts. No change needed.

---

## Test Changes Summary

### Tests to Remove
- `contracts.test.ts`: "Create DRAFT contract, edit, then activate" (DRAFT flow no longer in UI)

### Tests to Modify
- `contracts.test.ts`: "Activate contract without meals" → "Create ACTIVE contract without meals" (should fail in validation)

### Tests to Add
- `students.test.ts`: "Enroll student with contract and payment in one action"
- `students.test.ts`: "Enroll fails if overlap detected; student not created"
- `contracts.test.ts`: "Create contract as ACTIVE directly"
- `contracts.test.ts`: "Reject edit if any meal served"
- `contracts.test.ts`: "Renew contract from most recent"
- `payments.test.ts`: "Add payment to active contract, confirmed immediately"
- `authorization.test.ts`: "STAFF cannot call enroll action"
- `authorization.test.ts`: "Owner A cannot enroll in Cafeteria B"

---

## Implementation Plan: Small Commits

Each commit leaves all checks (lint, typecheck, test, build) green.

### Commit 1: Add `enrollStudentWithContract` service (no UI yet)
- `src/features/students/schema.ts`: Add `enrollStudentWithContractSchema`
- `src/features/students/service.ts`: Add `enrollStudentWithContract(...)`
- `src/features/contracts/service.ts`: Add `createActiveContract(...)`
- `src/features/payments/service.ts`: Modify to support immediate confirmation
- `tests/integration/students.test.ts`: Add test for atomic enrollment
- Commit: `feat(enroll): add atomic student+contract+payment service [ENROLL-01]`

### Commit 2: Add server actions
- `src/features/students/actions.ts`: Add `enrollStudentWithContractAction`
- `src/features/contracts/actions.ts`: Add `createActiveContractAction`
- `src/features/payments/actions.ts`: Modify to call immediate-confirm payment
- `tests/integration/authorization.test.ts`: Add STAFF denial test
- Commit: `feat(enroll): add server actions with permission checks [ENROLL-02]`

### Commit 3: Update contract edit to block edits after meals served
- `src/features/contracts/repository.ts`: Add `countServedMealsOnContract(...)`
- `src/features/contracts/service.ts`: Modify `editDraftContract` to check for served meals
- `src/features/contracts/rules.ts`: Add validation logic
- `tests/integration/contracts.test.ts`: Add test for edit restriction
- Commit: `feat(contracts): block editing after meals served [ENROLL-03]`

### Commit 4: Add unified status badge component
- `src/features/contracts/components/contract-status-badge.tsx`: New component
- `src/features/contracts/schema.ts`: Add derived status type
- `tests/`: Add unit test for badge logic
- Commit: `ui(contracts): add unified status badge [ENROLL-04]`

### Commit 5: Update student enroll page form
- `src/features/students/components/student-form.tsx`: Extend to include contract + payment
- `src/app/(app)/students/new/page.tsx`: Update heading and layout
- `tests/e2e/`: Add E2E test for enrollment flow
- Commit: `ui(students): unified enrollment form [ENROLL-05]`

### Commit 6: Add student detail pages for new contract and renew
- `src/app/(app)/students/[id]/new-contract/page.tsx`: New page
- `src/app/(app)/students/[id]/renew/page.tsx`: New page
- `src/app/(app)/students/[id]/page.tsx`: Add buttons and layout
- Commit: `ui(students): add new-contract and renew pages [ENROLL-06]`

### Commit 7: Update contracts detail page (remove DRAFT UI, add payment form)
- `src/app/(app)/contracts/[id]/page.tsx`: Remove DRAFT edit button, add "Add payment" form
- `src/features/contracts/components/contract-form.tsx`: Update to standalone form
- Commit: `ui(contracts): remove DRAFT UI, add payment entry [ENROLL-07]`

### Commit 8: Update tests and documentation
- `tests/integration/contracts.test.ts`: Remove DRAFT activation tests, add new tests
- `docs/PROGRESS.md`: Document changes
- `docs/DECISIONS.md`: Add enrollment decision
- Commit: `test(enroll): update contract and integration tests [ENROLL-08]`

### Commit 9: Final validation and cleanup
- Run full CI: lint, typecheck, test, build, E2E
- Verify no test weakening or deletion (only modifications for changed flow)
- Commit: `docs(enroll): final validation and changelog [ENROLL-09]`

---

## Questions for Owner Approval

1. **DRAFT enum value:** Keep in schema (Option A) or remove with migration (Option B)?
   - Recommendation: Option A (safe)

2. **Payment confirmation:** Confirm payments immediately on creation (no PENDING step in UI)?
   - Current: Payment has PENDING → CONFIRMED step
   - New: Payment created with CONFIRMED immediately
   - Should we keep the ability to record payments as PENDING for future use? (Answer: yes, keep enum, just don't use)

3. **Contract end date:** Auto-calculate based on "One calendar month" or "N days"?
   - If "One calendar month": end_date = start_date + 1 month - 1 day
   - If "N days": end_date = start_date + N - 1 day
   - Both should be inclusive (service_date <= end_date allows meals)

4. **Orphaned student on contract failure:** Current mitigation is transaction rollback. Acceptable?

5. **Edit restrictions:** After first meal served, block all edits (dates, amount, meals)?
   - Owner must cancel and create new contract to change terms?
   - Recommendation: Yes, simplifies logic and prevents post-hoc contract manipulation

6. **Renew logic:** Pre-fill meals and amount from most recent contract, ignore cancelled contracts?
   - Recommendation: Use most recent (by end_date DESC), regardless of status

---

## Summary

**What changes:**
- New atomic server action: register student + activate contract + collect payment in one form
- Contracts created ACTIVE directly (DRAFT never shown in UI)
- Payment confirmed immediately upon entry (no PENDING step)
- Unified status badge (Paid / Payment due X ETB / Grace until [date] / Expired / Suspended / Cancelled)
- New pages: "New contract" and "Renew" on student detail
- Existing "Activate contract" flow removed from UI (kept in service for backward compat if needed)

**What stays:**
- DRAFT and PENDING enum values (kept in schema, unused by new code)
- Grace period design (IMPL-15) works on top
- All existing permissions and tenant isolation checks
- All existing tests pass (modified as needed for changed flow)

**Risks:** All mitigated (see Risk Analysis above)

---

## Next Steps

1. Owner reviews and approves/rejects each question above
2. Confirm: "No code changes until approval"
3. Once approved: Begin Commit 1

