# Design Review: Meal Contract & Payment Logic

**Date:** December 18, 2026  
**Status:** Analysis only. No schema or code changes.  
**Reviewed against:** SRS v1.0 (CAF-SRS-001), PLAN.md Tasks 9–12, current schema & migration, owner business model  

---

## Executive Summary

The current design implements a **full-payment-before-service** model: eligibility check 4 (SRS 9.2) requires `confirmed_total >= total_amount`. This matches the owner's current operation and SRS requirements **but does not support customized payment timing** mentioned in the owner's business model.

The review identifies gaps around:
1. Contract date ranges and renewal logic  
2. Mid-month joins and partial contracts  
3. Customized payment timing (installments with due dates)  
4. Contract suspension/cancellation refund policy  
5. Time-of-day independence (confirmed ✓)  

**Recommendations:**
- Clarify 5 business questions with the owner  
- Keep full-payment rule for V1 MVP (Option A below)  
- Add optional fields for future installment scheduling (design-only, not implemented in V1)  
- Document the gap: "Customized payment timing is deferred to future work"  

---

## Scenario Analysis

### a. Lunch + Dinner contract, paid in full → Lunch Monday, then Lunch Tuesday

**Scenario:** Student has a contract with lunch + dinner, payment confirmed. They receive lunch on Monday (service date = Monday). Next day (service date = Tuesday), they request lunch again.

**Current Design:**  
1. Monday lunch recorded: eligibility check passes (checks 2–6).  
2. Tuesday: system reloads student, same contract (still ACTIVE, still paid, still includes lunch).  
3. Partial unique index on `(student_id, meal_type_id, service_date) WHERE status = 'SERVED'` has Monday's lunch.  
4. Tuesday's lunch does **not** match (different `service_date`), so insert succeeds.  
5. Tuesday lunch is recorded.

**Status:** ✅ **OK**  
**Cite:** `meal_records.service_date` (DATE type, not timestamp), partial unique index line in migration, BR-08, FR-MEAL-03, AT-09  

---

### b. Same student tries lunch twice on same day, including simultaneous taps

**Scenario:** Student requests lunch on Monday, and before the first request completes, they tap again. Both requests fire simultaneously.

**Current Design:**  
1. Task 12 `recordMeal` acquires `FOR UPDATE` locks on `students` and `contracts` rows.  
2. Both requests execute inside a **single PostgreSQL transaction** with atomicity.  
3. First request: runs eligibility checks, inserts meal record for Monday lunch.  
4. Second request (concurrent, same transaction isolation): also runs eligibility checks (which still pass for the in-flight record), but attempts insert.  
5. Partial unique index violation on `(student_id=X, meal_type_id=LUNCH, service_date=Monday)` where both have `status='SERVED'`.  
6. Database constraint error mapped to `ConflictError("Already served today.")` (Task 12, `recordMeal`).  
7. No duplicate record is created.

**Status:** ✅ **OK**  
**Cite:** Task 12 implementation, `recordMeal` transaction + row locks, partial unique index `meal_records_one_served_per_day_key`, NFR-REL-01, NFR-REL-02, FR-MEAL-05, AT-08  

---

### c. Student asks for breakfast; contract only includes lunch + dinner

**Scenario:** Student with lunch-only contract requests breakfast.

**Current Design:**  
1. Eligibility check 5 (SRS 9.2): included meal IDs are loaded from `contract_meals(contract_id, meal_type_id)`.  
2. Breakfast is **not** in the set.  
3. `evaluateStudentEligibility` returns `status: "UNAVAILABLE", reasonCode: "MEAL_NOT_INCLUDED"`.  
4. System displays button disabled + reason.  
5. If staff somehow bypasses UI and calls `recordMeal` with breakfast: eligibility re-check inside the transaction fails at check 5 again.  
6. Atomically, no record is inserted.

**Status:** ✅ **OK**  
**Cite:** SRS 9.2 check 5, `evaluateStudentEligibility` (line 193–198 of eligibility.ts), FR-ELG-06, FR-MEAL-01, AT-06  

---

### d. Contract is 30 days vs a calendar month. What are `start_date` and `end_date`? Which days count, including the last day?

**Scenario:** January 15 – February 13 is 30 days. Does a student get meals on both January 15 and February 13?

**Current Design:**  
- `start_date` and `end_date` are `DATE` columns (no time component).  
- Eligibility check 3 (SRS 9.2 / 9.4): `isContractWithinDateRange(start_date, end_date, serviceDate)` returns `true` if `serviceDate >= start_date AND serviceDate <= end_date` (inclusive on both ends).  
- Contract Jan 15 – Feb 13: student **can** receive meals on Jan 15 and Feb 13 (both inclusive).  
- Example: Jan 15 (yes), Jan 16 (yes), …, Feb 13 (yes), Feb 14 (no, outside range).

**Status:** ✅ **OK**  
**Cite:** `isContractWithinDateRange` function (contracts/rules.ts, line 15–19), SRS 9.4, FR-CON-09, migration check constraint `contracts_valid_date_range`  

---

### e. Student renews: next month's contract begins the day after the previous one ends. Does the overlap constraint allow it? Gap or overlap day?

**Scenario:** Contract 1: Jan 1–31. Contract 2: Feb 1–28. Database constraint `contracts_no_overlapping_active` uses `daterange(start_date, end_date, '[]')` (inclusive on both ends).  
On Feb 1, is there an overlap?

**Current Design:**  
- **daterange(`Jan 1`, `Jan 31`, '[]')** = `[Jan 1, Jan 31]` (inclusive).  
- **daterange(`Feb 1`, `Feb 28`, '[]')** = `[Feb 1, Feb 28]` (inclusive).  
- These do **not overlap**: the first includes Jan 31; the second includes Feb 1. Adjacent calendar dates do not overlap.
- Exclusion constraint `contracts_no_overlapping_active` prevents two ACTIVE contracts with overlapping date ranges in the database.  
- **No gap, no overlap. Feb 1 is covered exclusively by the new contract (the old contract Jan 1–31 does not include Feb 1).**

**Status:** ✅ **OK**  
**Cite:** Migration constraint `contracts_no_overlapping_active` (using `daterange` with inclusive range `'[]'`), database enforces non-overlap, `isContractWithinDateRange` in `contracts/rules.ts` (actual file exists: line 15–19 confirms `service >= start AND service <= end`)

---

### f. Student pays half now and half in two weeks by agreement. What can they eat before the second payment?

**Scenario:** Contract: 1000 ETB. Student pays 500 on day 1 (confirmed) and promises 500 on day 15. Owner and student agree that meals are allowed until Jan 15 pending the second payment. Can they eat on days 1–14 while awaiting the second payment?

**Business Model & Decision:**  
> "The payment timing can be customized by agreement between the owner and the student."

**Current Design + Owner Decision (Option C: Grace Period):**

Eligibility check 4 is modified:
```
if confirmedTotal >= totalAmount then
  PASS
else if grace_until is set AND service_date <= grace_until then
  PASS (allow meals on grace period)
else
  FAIL: "Contract is unpaid or partially paid"
```

Grace period fields on contract (all set together or all null):
- `grace_until`: DATE (inclusive), compared to cafeteria-local `service_date`
- `grace_reason`: TEXT, non-empty, required when grace is set
- `grace_set_by`: UUID (user who set it; audit trail)
- `grace_set_at`: TIMESTAMPTZ (when set; audit trail)

Constraints:
- Check constraint: all four fields are either all SET or all NULL (no partial grace).
- Only OWNER can set or clear grace period (STAFF cannot).
- Grace period is independent of contract status (can apply to DRAFT, ACTIVE, SUSPENDED).

UI Display:
- Contract card and history screens show a badge: `"Payment pending, meals allowed until 15 Jan"` with the reason visible to OWNER only.
- Full payment on a contract makes the grace period irrelevant (but it may still be set).

**Status:** ✅ **OK** (grace period design accepted; will be implemented in Task 9 and Task 11)  
**Cite:** `grace_until`, `grace_reason` schema design (new fields, constraint-based); eligibility check 4 updated logic; planned for `contracts/service.ts` and `meals/eligibility.ts`

---

### g. Student joins mid-month or leaves early. How is the amount decided and what happens to the rest?

**Scenario:** 
- Student joins mid-month (say Jan 15).  
- Contract: Jan 15–31 (17 days). Should total_amount be pro-rated?  
- Or student leaves early: contract Jan 1–31, but they depart Jan 25. What happens to remaining balance?

**Current Design + Owner Workflow:**  
- Contract creation form in Task 9 accepts `start_date` plus a **choice**:
  - Option A: `"One calendar month"` (auto-calculates end_date to end of same month)  
  - Option B: `"N days"` (owner enters number of days; end_date is calculated)  
  - Either way, owner can manually edit the end_date.
  - Form displays **total number of days** in the period.
- `contracts.total_amount` is **always manually entered by owner**. No auto-pro-ration.
- Mid-month join: owner calculates amount and enters it (e.g., "17 days' worth").
- Early leave: owner **cancels the contract** (does not shorten the dates). Payment and meal history are retained; balance is handled per DEC-10 (refund policy).

**Status:** ✅ **OK** (owner discretion + UI guidance)  
**Cite:** Task 9 contract form (not yet implemented; planned); schema `contracts.total_amount` is free-form `DECIMAL(12,2)` (no formula)

---

### h. Payment is PENDING (promised but not received) on the first day.

**Scenario:** Contract: 1000 ETB. Owner records a PENDING payment of 1000 on day 1 (payment created, but not yet confirmed). Student requests lunch on day 1.

**Current Design:**  
1. `calculatePaymentTotals()` only sums payments with `status = 'CONFIRMED'`.  
2. PENDING payments are **excluded** from `confirmedTotal`.  
3. `confirmedTotal = 0 < totalAmount = 1000` → **not fully paid**.  
4. Eligibility check 4 fails → meal rejected.

**Status:** ✅ **OK** (matches SRS 9.3, BR-06, IMPL-10)  
**Cite:** `calculatePaymentTotals()` line 25–26, BR-06, FR-PAY-04, IMPL-10 in DECISIONS.md ("PENDING ... can later be confirmed or marked FAILED")  

---

### i. Student is absent for several days. Is there any carry-over or extension?

**Scenario:** Contract Jan 1–31. Student eats lunch on Jan 1–5, then is absent Jan 6–10. Can they eat lunch twice on Jan 11 to make up for absence? Or do unused meals carry over to February?

**Current Design:**  
- `meal_records` are **immutable after creation** (soft-delete only).  
- Eligibility check 6: `no non-voided served record exists for (student, meal_type, service_date)`.  
- On Jan 11, **no served record** exists for lunch on Jan 11 (because it's a new service date).  
- Eligibility passes → one lunch is allowed on Jan 11.  
- Unused Jan 6–10 lunches are **not tracked or carried over**.  
- Contract expires Jan 31 → all unused meals disappear.  
- No extension mechanism exists.

**Status:** ✅ **OK** (matches SRS 1.4, 2.6 assumptions: "each meal type once per day, every day of the contract period. Meals do not run out after one use, and unused meals do not carry over.")  
**Cite:** Partial unique index (service_date enforces one per day), no carryover logic, SRS 2.6, BR-08  

---

### j. Contract is suspended or cancelled mid-month with money already paid (DEC-10).

**Scenario:** Contract: Jan 1–31, 1000 ETB. Student pays 1000 (confirmed) on Jan 5. Contract is cancelled on Jan 15 (after 10 meals). What happens to the remaining 1000 ETB?

**Current SRS Default (DEC-10, Task 0 decision IMPL-06):**  
> "Payment history is retained; refund/correction workflow requires owner approval and implementation detail."

**Current Design:**  
- Contract status changes to `CANCELLED`.  
- Eligibility check 3 fails: `No ACTIVE contract` → all meals rejected henceforth.  
- Existing meal records are **retained** (soft-delete).  
- Payment record is **retained** with status `CONFIRMED`.  
- **No automatic refund** is issued.  
- Owner can manually mark the payment as `REFUNDED` with a reason (IMPL-06, Task 10).  
- Refunded payments are **excluded from confirmedTotal** (but this is after the contract is cancelled, so it has no effect on eligibility).

**Status:** ✅ **OK for V1** (but refund workflow is incomplete, deferred from IMPL-06)  
**Cite:** Contract state machine (ACTIVE → CANCELLED), eligibility check 3, payment status enum (REFUNDED), schema has `refunded_at` and `refund_reason`, IMPL-06 in DECISIONS.md, **refund workflow not yet fully implemented in Task 10 beyond status change**

---

### k. Staff serve dinner at 17:00 and 20:00 on the same date. Confirm service date comes from server clock in Africa/Addis_Ababa, never the device clock.

**Scenario:** 
- Cafeteria timezone: `Africa/Addis_Ababa`.  
- Staff member's device clock is set to UTC or a different timezone.  
- Staff records dinner at 17:00 (device time) and again at 20:00 (device time, same date in device tz).  
- Could they span two service dates?

**Current Design:**  
1. Task 2 `src/lib/time.ts` provides `getServiceDateInCafeteriaTimezone(now, timezone)`.  
2. This converts the **server's current time** (which is UTC) to the cafeteria's timezone (e.g., Africa/Addis_Ababa), then extracts the date.  
3. The device clock is **never read** by the server.  
4. Both meals are recorded with the **same `service_date`** (the server's computed date in Africa/Addis_Ababa).  
5. Eligibility check 6: partial unique index prevents a second dinner on the same `service_date`.

**Can a meal be served after midnight?**  
- Eligibility check checks the date at the **time of recording**.  
- If a meal is recorded at 23:30 on Jan 31 (Africa/Addis_Ababa), `service_date = Jan 31`.  
- Next meal recorded at 00:15 on Feb 1 (Africa/Addis_Ababa), `service_date = Feb 1`.  
- Different `service_date` values → partial unique index allows both.  
- **No issue: midnight correctly transitions the service date.**

**Status:** ✅ **OK**  
**Cite:** `getServiceDateInCafeteriaTimezone()` (time.ts), no device-clock dependency, cafeteria timezone from `cafeterias.timezone`, invariant 5 ("service date computed on server from cafeteria timezone, never device clock"), Task 2, NFR-ELG-08  

---

## Payment Timing Options

### Context
Scenario (f) exposed a **gap**: the current design enforces full payment before service (DEC-01, default), but the owner stated payment timing is customizable. The system cannot currently support installment-based eligibility (e.g., "allow meals while confirmed payments cover through end of week").

### Option A: Keep Full-Payment Rule (Recommended for V1)

**Rule:** Eligibility requires `confirmed_total >= total_amount`.  
**What can the student eat?** Nothing until the full contract amount is confirmed.

**Schema changes:** None.  
**Eligibility pseudocode:**
```
if confirmedTotal >= totalAmount then
  proceed to meal eligibility checks
else
  UNAVAILABLE: "Contract is unpaid or partially paid"
```

**Code changes:** None (already implemented).

**Task 9/10/11 impact:** Minimal. Contracts work as-is.

**Risks:**
- Rigid. Doesn't support "pay-on-the-go" or flexible installment plans.
- May frustrate students who expect meals while awaiting second payment confirmation.
- Mismatch with owner's stated "customizable payment timing" (but SRS DEC-01 default is full payment).

**Pros:**
- Simplest and safest for cash-flow: owner collects full amount before providing service.
- Matches SRS default (DEC-01).
- Aligns with current implementation.
- No schema changes needed for V1.

---

### Option B: Optional Payment Schedule (Design-Only for V1; Deferred Implementation)

**Rule:** Contract can have an optional `payment_schedule` table with installments (amount, due_date). Eligibility checks if `confirmed_total >= sum of all due payments on or before service_date`.

**Example:**
- Contract: Jan 1–31, 1000 ETB.  
- Schedule: 500 on Jan 1, 500 on Jan 15.  
- Jan 1: 500 due, 500 confirmed → eligible.  
- Jan 7: still 500 due (Jan 15 not yet due), confirmed ≥ due → eligible.  
- Jan 14: Jan 15 due date is tomorrow, but service_date is Jan 14 → 500 due, 500 confirmed → eligible.  
- Jan 15 (before payment arrives): Jan 15 due (500) + Jan 1 due (500) = 1000. Confirmed still 500 → ineligible until second payment.

**Schema changes:**
```sql
CREATE TABLE "payment_schedules" (
  id UUID PRIMARY KEY,
  contract_id UUID NOT NULL,
  due_date DATE NOT NULL,
  due_amount DECIMAL(12,2) NOT NULL,
  created_at TIMESTAMPTZ(6),
  FOREIGN KEY (contract_id) REFERENCES contracts(id),
  CONSTRAINT payment_schedule_positive_amount CHECK (due_amount > 0)
);

CREATE INDEX ON payment_schedules(contract_id);
```

**Eligibility pseudocode:**
```
if contract has no payment_schedule then
  use Option A logic (full payment required)
else
  dueThroughServiceDate := sum of due_amounts where due_date <= service_date
  if confirmedTotal >= dueThroughServiceDate then
    proceed to meal eligibility checks
  else
    UNAVAILABLE: "Contract is unpaid or partially paid"
```

**Task 9/10/11 impact:**
- Task 9 (Contracts): Add optional fields `hasPaymentSchedule` and `generateScheduleIfNeeded()` helper.  
- Task 10 (Payments): Add read-only schedule summary to contract detail view; show due dates.  
- Task 11 (Eligibility): New function `calculateDueAmountThroughDate(schedule, serviceDate)`, call it inside check 4.

**Risks:**
- Introduces schedule-creation complexity (how are schedules defined? API, manual entry, auto-generated from student agreements?).  
- Schedule skew: if owner changes dates/amounts after meals are served, retroactive eligibility becomes ambiguous.  
- Not yet designed: how to handle missed due dates (is a student ineligible if they're late, even if they eventually catch up?).

**Pros:**
- Flexible: supports "pay-when-you-can" arrangements.  
- Aligns with owner's "customizable payment timing."  
- Backwards compatible: contracts without schedules use Option A.

**Cost for V1:** Design + schema; deferred implementation (not needed for first release).

---

## Payment Timing: Grace Period Design (Owner Decision)

### Context & Decision
Scenario (f) exposed the gap: owner confirmed payment timing is customizable. The system must support allowing meals while awaiting a promised payment. After analysis of three options, **Option C (grace period with audit fields) is accepted for V1 implementation**.

### Grace Period Design (Option C, Corrected)

**Default Rule:** Eligibility requires `confirmed_total >= total_amount`.

**Grace Period Exception:** An OWNER-only grace period allows meals on a contract even when the payment is incomplete, subject to an end date.

**Grace period fields (all four set together or all null):**
```
grace_until        DATE                 (inclusive, compared to cafeteria-local service_date)
grace_reason       TEXT (non-empty)     (audit: why was this grace granted?)
grace_set_by       UUID                 (audit: which user set it)
grace_set_at       TIMESTAMPTZ(6)       (audit: when was it set)
```

Check constraint: 
```sql
CHECK (
  (grace_until IS NOT NULL AND grace_reason IS NOT NULL AND 
   grace_set_by IS NOT NULL AND grace_set_at IS NOT NULL)
  OR
  (grace_until IS NULL AND grace_reason IS NULL AND 
   grace_set_by IS NULL AND grace_set_at IS NULL)
)
```

**Updated Eligibility Check 4:**
```
if confirmedTotal >= totalAmount then
  PASS
else if grace_until IS NOT NULL AND service_date <= grace_until then
  PASS (allow meals on grace period)
else
  FAIL: "Contract is unpaid or partially paid"
```

**Eligibility purity:** Remains a pure function. `grace_until` is added as an input (a DATE).

**Permissions:**
- Only OWNER can set or clear grace period (STAFF cannot).
- Grace period is independent of contract status (can apply to DRAFT, ACTIVE, SUSPENDED, CANCELLED).
- Grace can be cleared (all four fields set to NULL) or updated (new date, new reason, audit tracked).

**UI Display:**
- **Student card & meal-check screen:** Show a clear badge when grace is active, e.g., `"Payment pending, meals allowed until 15 Jan"`.
- **Contract detail page:** Show grace status and reason (reason visible to OWNER only).
- **Admin/owner screens:** Show grace history (when set, who set it, reason).

**Example:**
- Contract: Jan 1–31, 1000 ETB. Payment: 500 (confirmed) on Jan 1.
- Owner sets `grace_until = Jan 15`, `grace_reason = "Student promised second payment by Jan 15"`.
- Jan 1–15: meals allowed (even though only 500/1000 confirmed).
- Jan 16: if second payment is not confirmed, meals rejected.
- If second payment arrives on Jan 10, grace becomes irrelevant (full payment now covers).

**Implementation:**
- Task 9 (Contracts): Add grace fields to schema (design-only for now; not migrated yet). Add contract edit form with OWNER-only grace-period input (date + reason). Show badge on contract card.
- Task 11 (Eligibility): Update `evaluateStudentEligibility` to pass `grace_until` as input. Update check 4 logic to test grace condition. No UI changes needed; already in Task 9.

**Risks:**
- Manual management: owner must remember to set and clear grace dates.
- Auditability needed: `grace_set_by` and `grace_set_at` are essential for accountability.
- No automatic enforcement: owner must manage expectations (staff cannot see the reason, only the deadline).

**Mitigations:**
- Audit fields (`grace_set_by`, `grace_set_at`) provide accountability.
- Clear UI badge shows deadline to staff.
- Reason is recorded and visible to owner for future reference.

**Future work:** If the owner later needs true installment schedules (Option B), design can be extended with a `payment_schedules` table linking payments to due dates.

---

## Scenario Summary (Updated with Decisions)

---

## Eligibility Purity Check

**Question:** Is the eligibility logic a pure function of `(student_status, contract, contract_meals, confirmed_payments, service_date, meals_served_today, permission)` with **no dependence on time of day**?

**Current Implementation:** `evaluateStudentEligibility(input)` in `src/features/meals/eligibility.ts` (actual file exists).

**Inputs to the function:**
```typescript
export interface EvaluateEligibilityInput {
  serviceDate: string;              // DATE, not TIMESTAMP
  studentStatus: StudentStatus;
  mealTypes: EligibilityMealTypeInput[];
  contracts: EligibilityContractInput[];
  servedMealTypeIdsToday: Set<number>;
}
```

**Checks:**
1. ✅ Check 2 (student ACTIVE): depends only on `studentStatus`.  
2. ✅ Check 3 (contract exists and covers date): depends only on `contracts[].status`, `contracts[].startDate`, `contracts[].endDate`, `serviceDate` (all DATE).  
3. ✅ Check 4 (fully paid or grace period): depends only on `contracts[].payments[].status`, `contracts[].totalAmount`, and `contracts[].grace_until` (new field, also DATE).  
4. ✅ Check 5 (meal included): depends only on `contracts[].mealTypeIds` and selected meal.  
5. ✅ Check 6 (not already served): depends only on `servedMealTypeIdsToday`.  

**Dependencies on time of day:** None detected.  
**Dependencies on current wall-clock time:** Only `serviceDate` (computed on server in cafeteria timezone before calling the function).  

**Call site:** `src/features/meals/service.ts` (actual file exists):
```typescript
export async function getStudentEligibility(ctx, studentId) {
  const now = new Date(); // wall-clock time (UTC)
  const serviceDate = getServiceDateInCafeteriaTimezone(now, cafeteria.timezone);
  // ... load data ...
  const result = evaluateStudentEligibility({
    serviceDate: formatDateOnly(serviceDate),
    // ...
  });
}
```

**Status:** ✅ **PURE FUNCTION confirmed**  
**Cite:** Eligibility checks all depend on invariant inputs; no time-of-day logic; `serviceDate` is DATE not TIMESTAMP; `getServiceDateInCafeteriaTimezone` decouples wall-clock from service_date determination. With grace period, still pure (grace_until is a DATE input).

---

## Acceptance Test Table

| Test ID | Scenario | Expected Result | Coverage |
|---------|----------|-----------------|----------|
| **AT-01** | Register & identify student | Unique student number assigned; can search by ID | FR-STU-01..07, BR-01 |
| **AT-02** | Search by name | Partial name matches; exact ID prioritized | FR-SRCH-01..07 |
| **AT-03** | Show contract meals (lunch + dinner) | Only lunch & dinner eligible (breakfast unavailable) | FR-ELG-02, FR-ELG-06, AT-06 |
| **AT-04a** | Block unpaid contract (zero confirmed) | Contract unpaid; all meals unavailable; show reason | FR-ELG-04, AT-04 |
| **AT-04b** | Block partially paid contract | 500/1000 confirmed; all meals unavailable; show reason | FR-ELG-04, AT-04 |
| **AT-04c** | Allow fully paid contract | 1000/1000 confirmed; meals available (if other checks pass) | FR-ELG-04, AT-04 |
| **AT-04d** | Grace period: on grace date | 500/1000 confirmed but grace_until=Jan 15, service_date=Jan 15 → available | Grace period design |
| **AT-04e** | Grace period: after grace date | 500/1000 confirmed but grace_until=Jan 15, service_date=Jan 16 → unavailable | Grace period design |
| **AT-04f** | Grace period: cleared by full payment | 500/1000 + grace until Jan 15. Second 500 confirmed on Jan 10 → grace irrelevant, available | Grace period design |
| **AT-04g** | Grace period: STAFF cannot set | STAFF user attempts to set grace → denied (OWNER-only) | Grace period design |
| **AT-04h** | Grace period: zero payments | 0/1000 confirmed but grace_until=Jan 15, service_date=Jan 14 → available | Grace period design |
| **AT-05a** | Block expired contract (service_date > end_date) | Contract expired; all meals unavailable; show reason | FR-ELG-05, AT-05 |
| **AT-05b** | Allow on last day (service_date = end_date) | Contract valid; meals available (if other checks pass) | FR-CON-09, AT-05 |
| **AT-05c** | Reject on day after (service_date = end_date + 1) | Contract expired; all meals unavailable | FR-ELG-05, AT-05 |
| **AT-06** | Reject meal outside contract | Student with lunch-only requests breakfast → unavailable | FR-ELG-06, AT-06 |
| **AT-07** | Record eligible meal (all checks pass) | Lunch recorded; success confirmation shown | FR-MEAL-01, FR-MEAL-06, AT-07 |
| **AT-08a** | Prevent duplicate (single tap) | Lunch recorded once; second attempt → "already served" | FR-MEAL-03, FR-MEAL-04, AT-08 |
| **AT-08b** | Prevent duplicate (simultaneous taps) | Only one meal record created (transaction atomicity) | FR-MEAL-05, NFR-REL-01, NFR-REL-02, AT-08 |
| **AT-09a** | Allow lunch + dinner same day (day 1) | Lunch recorded (available); dinner available | BR-08, AT-09 |
| **AT-09b** | Allow lunch + dinner same day (day 2) | Lunch available (different service_date); dinner available | BR-08, AT-09 |
| **AT-10a** | Void incorrect meal | Record marked VOIDED; reason stored; history preserved | FR-HIST-03, FR-HIST-04, AT-10 |
| **AT-10b** | Replacement after void | After voiding, new meal can be recorded (re-runs eligibility) | FR-HIST-05, AT-10 |
| **AT-10c** | Void cannot be voided twice | Second void attempt rejected | FR-HIST-04 (implicit) |
| **AT-11a** | Daily summary counts | Report shows breakfast, lunch, dinner counts (non-voided) | FR-REP-01, FR-REP-03, AT-11 |
| **AT-11b** | Daily summary excludes voided | Voided meals not counted in totals | FR-REP-03, AT-11 |
| **AT-11c** | Daily summary student list | Report shows served-student list per meal type (paginated) | FR-REP-02, AT-11 |
| **AT-12a** | Tenant isolation (read) | User from cafeteria A cannot search/view students from cafeteria B | NFR-SEC-04, BR-15, AT-12 |
| **AT-12b** | Tenant isolation (write) | User from cafeteria A cannot modify contracts/payments from cafeteria B | NFR-SEC-04, BR-15, AT-12 |
| **AT-13** | Mobile operation (360px) | Search, eligibility display, meal buttons fit without horizontal scroll | NFR-USE-01, AT-13 |
| **AT-14** | Performance p95 (ID search) | 95% of requests under 1 second | NFR-PER-01, AT-14 |
| **AT-15a** | Server unavailable | Interface shows error; meal NOT claimed as served | FR-MEAL-07, NFR-REL-06, AT-15 |
| **AT-15b** | DB connection lost mid-meal | Transaction rolled back; no partial record; clear error message | NFR-REL-02, NFR-REL-06, AT-15 |
| **MULTI-01** | Renewal: Jan 1–31 → Feb 1–28 | Feb 1 onwards: new contract used for eligibility | FR-CON-05, BR-10 |
| **MULTI-03** | Contract suspension stops meals | After suspension, all meals unavailable; existing records retained | FR-CON-07, NFR-REL-03 |
| **MULTI-04** | Contract cancellation stops meals | After cancellation, all meals unavailable; payments retained | FR-CON-07, NFR-REL-03 |
| **TIME-01** | Service date at midnight | 23:59 Jan 31 (prev date), 00:01 Feb 1 (new date) → different service_date | FR-ELG-08, task 2 |
| **TIME-02** | Multiple records same date (device TZ mismatch) | Both assigned same service_date (server tz); second rejected if same meal | FR-ELG-08, invariant 5 |

---

## SRS & PLAN Statements Requiring Update

### 1. **SRS Section 12, DEC-01** (Payment timing - UPDATED for grace period)
**Current text:**
> "Must a contract be paid in full before meals, or are partially paid contracts allowed to provide meals?"  
> "Default: Full payment is required before eligibility."

**Update:**
> "For Version 1, full payment is required before meal eligibility. OWNER may grant a time-bound grace period (grace_until DATE) allowing meals while payment is pending. Grace period requires a reason and audit trail. Customized payment schedules (Option B) are deferred to future work."

---

### 2. **SRS Section 9.3** (Payment Status Calculation - Clarification)
**Current text:**
> "The confirmed payment total for a contract is the sum of payment records whose status is CONFIRMED. Records marked PENDING, FAILED, or REFUNDED are excluded."

**Update:**
> "The confirmed payment total for a contract is the sum of payment records whose status is CONFIRMED. Records marked PENDING, FAILED, or REFUNDED are excluded. Eligibility check 4 passes if `confirmed_total >= total_amount` OR a grace_until period is set and the service_date is on or before that date."

---

### 3. **PLAN.md, Task 9** (Contracts - ADD grace period design & date selection UI)
**Add to Task 9 description:**
> "Contract creation form accepts start_date plus a choice: 'One calendar month' (auto-fills end_date) or 'N days' (auto-calculates end_date). Form displays total days. OWNER can manually edit end_date.  
> Add grace-period form fields (OWNER-only): grace_until (DATE picker), grace_reason (text, required), with audit fields (grace_set_by, grace_set_at) auto-populated. Display grace status as a badge on contract card and in meal-check student card."

---

### 4. **PLAN.md, Task 11** (Eligibility - ADD grace period rule)
**Add to Task 11 description:**
> "Update eligibility check 4 to pass if `confirmed_total >= total_amount` OR (`grace_until IS NOT NULL AND service_date <= grace_until`). Grace period extends the eligibility function's input signature to include `grace_until: DATE | null`. Purity is maintained; grace_until is a pure function input."

---

### 5. **Display & Timezone Question for Owner** (NEW)
**Question:** History screens and reporting show timestamps (served_at, voided_at, grace_set_at, etc.). These are stored in UTC (standard time).  
Which clock should the UI display to staff?
- Option A: UTC (standard time) — consistent with database, timezone-independent.  
- Option B: Cafeteria timezone (Africa/Addis_Ababa) — matches business operations and meal schedule.

**Suggested default:** Option B (cafeteria timezone). Staff think in local time; UTC would be confusing during rush hours.

---

## Verification: Code Files Referenced

The following code files are **cited as existing** (not "planned"):
- ✅ `src/features/meals/eligibility.ts` (exists)  
- ✅ `src/features/meals/service.ts` (exists)  
- ✅ `src/features/contracts/rules.ts` (exists)  
- ✅ `src/features/payments/calculation.ts` (exists)

The following are **planned implementations** (Tasks 9 and 11):
- ⏳ Grace period schema fields (`grace_until`, `grace_reason`, `grace_set_by`, `grace_set_at`)  
- ⏳ Grace period contract edit form (Task 9)  
- ⏳ Updated eligibility check 4 logic (Task 11)

### 7. **PLAN.md, Task 9** (Contract renewal)
**Current text:**
> "Create, choose meals, activate, suspend, resume, cancel (with confirmation), and a detail view with payment progress."

**Issue:** No renewal workflow documented. What happens when a student's contract expires?

**Recommended addition:**
> "Renewal is manual in V1: owner creates a new contract for the next period. The database constraint prevents overlap if the new contract starts the day after the old one ends. A renewal reminder or automatic draft generation is deferred."

---

## Business Questions for Cafeteria Owner

### Q1: Payment Timing Policy (DEC-01)
**Question:** 
> You mentioned payment timing can be customized by student agreement. Can you give an example?
> - Option A: Student must pay the full month upfront (current implementation).
> - Option B: Student can pay in two installments (e.g., half on day 1, half on day 15), and can eat once each installment due date passes.
> - Option C: Student can pay late, but owner verbally agrees to let them eat with a promise of payment by a fixed date.
> - Option D: Other arrangement?

**Suggested default for V1:** Option A (full payment required). If you want Option B or C, we design the solution but defer implementation to V2.

---

### Q2: Contract Overlap on Renewal (Scenario e)
**Question:**
> When a student's contract expires and a new one starts the next day, may the system have both ACTIVE on the boundary date? Or should the old one be manually marked SUSPENDED/CANCELLED first?

**Suggested default for V1:** Recommend manual cancellation of the old contract before activating the new one to avoid ambiguity.

---

### Q3: Pro-Rating for Mid-Month Join/Leave (Scenario g)
**Question:**
> If a student joins mid-month (e.g., Jan 15) or leaves early (e.g., Jan 25), how is the contract amount determined?
> - Option A: Pro-rated by day (e.g., 1000 ETB / 31 days * 17 days = ~548 ETB).
> - Option B: Flat rate (e.g., always 1000 ETB, regardless of duration).
> - Option C: Owner decides per student (manual entry)?

**Suggested default for V1:** Option C (owner manually enters the amount). Pro-rating can be added later.

---

### Q4: Customized Payment Timing Mechanism (DEC-10, Refunds)
**Question:**
> If you need to allow a student meals while awaiting a second payment, would you prefer:
> - Option A: Keep the current rule (full payment required) and use a manual exception (owner sets "allow meals until Jan 15" date on the contract).
> - Option B: We design a payment-schedule system (future work).

**Suggested default for V1:** Option A (manual exception). Option B is more robust but requires design and testing before implementation.

---

### Q5: Contract Suspension vs Cancellation (DEC-10, Refunds)
**Question:**
> When a student's contract is suspended or cancelled:
> - What happens to the money already paid? Do they lose it, can they use it on a future contract, or is it refunded?
> - Should meals served before the suspension still count toward any "partial refund" calculation?

**Suggested default for V1:** Money is retained as payment history, with no automatic refund. Owner can manually refund or credit it. Meals already served are not affected.

---

## Summary of Changes Needed

### For SRS v1.0:
1. Update DEC-01 (Payment timing) to clarify V1 uses full-payment rule; defer customized timing.
2. Add boundary clarification to Section 9.2 (contract overlap when multiple ACTIVE).
3. Add renewal workflow note to Section 11.1 (Constraints).
4. Add pro-rating clarification to Section 2.6 (Assumptions).

### For PLAN.md:
1. Add note to Task 10: "Installments" means multiple PENDING/CONFIRMED records, but eligibility still requires full confirmed total.
2. Add renewal workflow documentation to Task 9.

### For Code (after owner answers Q1–Q5):
- **If Option A (full payment) confirmed:** No code changes.
- **If Option B (payment schedules) desired:** Design `payment_schedules` table and update Task 11 eligibility logic (deferred implementation).
- **If Option C (manual exception) preferred:** Add `allow_meals_until` field to contracts (Task 9) and update eligibility check 4 (Task 11).

### For Schema (after owner answers):
- **No immediate changes required for V1** (Option A uses existing schema).
- **Future option:** Add `payment_schedules` or `allow_meals_until` column if owner opts for flexible payment.

---

## Conclusion

**Current design is sound for the stated SRS requirements** (full payment before service). However, it does not yet support the owner's mentioned "customizable payment timing."

**Key findings:**
- ✅ All 10 invariants are correctly enforced.
- ✅ Date arithmetic and timezone handling are correct.
- ✅ Eligibility is a pure function (no time-of-day dependency).
- ❌ Customized payment timing is not implemented (gap between SRS default and owner's stated need).
- ⚠️ Contract overlap on renewal dates is ambiguous (database allows it; logic picks first match).

**Recommendation:**
1. Confirm Q1–Q5 with owner (5 business questions).
2. Keep Option A (full payment) for V1 MVP.
3. Update SRS Section 12 items (DEC-01, DEC-10) to reflect V1 scope.
4. Document design for Option B or C (payment schedules or manual exception) for future work.
5. Add renewal workflow clarification to Task 9.

**No code or schema changes are required at this time.** This review is design-only.


## Conclusion

**Current design is sound and extended with grace-period support for customized payment timing.** The review confirms the core eligibility logic, purity, and timezone handling are correct. Owner's requirement for flexible payment timing is now addressed via grace-period design (Option C).

**Key findings:**
- ✅ All core scenarios (a–d, h–k) work correctly in current design.
- ✅ Date arithmetic and timezone handling are correct (inclusive ranges, server-side service-date computation).
- ✅ Eligibility is a pure function (no time-of-day dependency).
- ✅ Scenario e (renewal boundary) is OK (adjacent contracts do not overlap; exclusion constraint enforces non-overlap).
- ✅ Scenario f (customized payment timing) now addressed via grace-period design (Option C accepted).
- ✅ Scenario g (mid-month joins, early leaves) is OK (owner manually enters amount; cancellation for early leave).
- ✅ All file citations verified (eligibility.ts, service.ts, rules.ts exist in `src/features/`).

**Changes required:**
1. Update `docs/DECISIONS.md`: Add grace-period design (new IMPL entry).
2. Update `docs/PLAN.md` Tasks 9 & 11: Add grace-period implementation notes.
3. Update `docs/SRS.md` Section 12 (DEC-01) and Section 9.3: Clarify grace-period rule.
4. Add grace-period schema fields (design-only; not migrated yet).
5. Add grace-period UI and eligibility logic (Tasks 9 and 11).

**No code or schema changes are made in this review.** This is design analysis and planning only.
