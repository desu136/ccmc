import "dotenv/config";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { seedTwoCafeteriasFixture } from "./fixtures/two-cafeterias";
import { createDraftContract, activateContract } from "@/features/contracts/service";
import { recordMeal } from "@/features/meals/service";
import { recordPayment } from "@/features/payments/service";
import { requireAuth } from "@/lib/auth-guard";
import { createDatabaseHandle, type DatabaseHandle } from "@/lib/db";
import { getTestDatabaseUrl } from "@/lib/env";
import { ConflictError, NotFoundError } from "@/lib/errors";

describe("Atomic meal recording service (PostgreSQL integration)", () => {
  let handle: DatabaseHandle;
  let fixture: Awaited<ReturnType<typeof seedTwoCafeteriasFixture>>;

  beforeAll(() => {
    handle = createDatabaseHandle(getTestDatabaseUrl());
  });

  beforeEach(async () => {
    fixture = await seedTwoCafeteriasFixture(handle.client);
  });

  afterAll(async () => {
    await handle.disconnect();
  });

  it("blocks unpaid, expired, and non-included meals, and records eligible meals once per type per day (AT-03..09)", async () => {
    const ownerCtx = await requireAuth(handle.client, fixture.ownerA.token);
    const staffCtx = await requireAuth(handle.client, fixture.staffA.token);
    const serviceNow = new Date("2026-12-15T12:00:00.000Z");

    // AT-04: Unpaid contract is blocked
    await expect(
      recordMeal(
        handle.client,
        staffCtx,
        { studentId: fixture.studentA.id, mealTypeId: 2 },
        serviceNow,
      ),
    ).rejects.toBeInstanceOf(ConflictError);

    // Pay contractA in full (fixture.contractA includes LUNCH=2 only)
    await recordPayment(handle.client, ownerCtx, {
      contractId: fixture.contractA.id,
      amount: "1500.00",
      method: "CASH",
      moneyReceived: true,
    });

    // AT-06: BREAKFAST=1 not included in contract
    await expect(
      recordMeal(
        handle.client,
        staffCtx,
        { studentId: fixture.studentA.id, mealTypeId: 1 },
        serviceNow,
      ),
    ).rejects.toThrow("Meal not included");

    // AT-05: Expired date (2027-01-01 EAT) is blocked
    await expect(
      recordMeal(
        handle.client,
        staffCtx,
        { studentId: fixture.studentA.id, mealTypeId: 2 },
        new Date("2026-12-31T21:00:00.000Z"),
      ),
    ).rejects.toThrow("expired");

    // AT-07: Eligible LUNCH succeeds
    const recorded = await recordMeal(
      handle.client,
      staffCtx,
      { studentId: fixture.studentA.id, mealTypeId: 2 },
      serviceNow,
    );
    expect(recorded.mealTypeCode).toBe("LUNCH");
    expect(recorded.serviceDate).toBe("2026-12-15");

    // AT-08: Second LUNCH on same serviceDate is rejected with "Already served today."
    await expect(
      recordMeal(
        handle.client,
        staffCtx,
        { studentId: fixture.studentA.id, mealTypeId: 2 },
        serviceNow,
      ),
    ).rejects.toThrow("Already served today.");

    // AT-09: Different meal types on same day when contract includes both (LUNCH + DINNER)
    const draftBoth = await createDraftContract(handle.client, ownerCtx, {
      studentId: fixture.studentA.id,
      startDate: "2027-01-01",
      endDate: "2027-01-31",
      totalAmount: "2000.00",
      mealTypeIds: [2, 3],
    });
    await activateContract(handle.client, ownerCtx, draftBoth.id);
    await recordPayment(handle.client, ownerCtx, {
      contractId: draftBoth.id,
      amount: "2000.00",
      method: "CASH",
      moneyReceived: true,
    });

    const janNow = new Date("2027-01-10T12:00:00.000Z");
    const lunch = await recordMeal(
      handle.client,
      staffCtx,
      { studentId: fixture.studentA.id, mealTypeId: 2 },
      janNow,
    );
    const dinner = await recordMeal(
      handle.client,
      staffCtx,
      { studentId: fixture.studentA.id, mealTypeId: 3 },
      janNow,
    );
    expect(lunch.mealTypeCode).toBe("LUNCH");
    expect(dinner.mealTypeCode).toBe("DINNER");
  });

  it("produces exactly one SERVED row when 25 simultaneous requests fire (FR-MEAL-05)", async () => {
    const ownerCtx = await requireAuth(handle.client, fixture.ownerA.token);
    const staffCtx = await requireAuth(handle.client, fixture.staffA.token);
    const serviceNow = new Date("2026-12-15T12:00:00.000Z");

    await recordPayment(handle.client, ownerCtx, {
      contractId: fixture.contractA.id,
      amount: "1500.00",
      method: "CASH",
      moneyReceived: true,
    });

    const attempts = Array.from({ length: 25 }, () =>
      recordMeal(
        handle.client,
        staffCtx,
        { studentId: fixture.studentA.id, mealTypeId: 2 },
        serviceNow,
      ),
    );

    const results = await Promise.allSettled(attempts);
    const fulfilled = results.filter((r) => r.status === "fulfilled");
    const rejected = results.filter((r) => r.status === "rejected");

    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(24);
    for (const item of rejected) {
      const reason = (item as PromiseRejectedResult).reason;
      expect(reason).toBeInstanceOf(ConflictError);
      expect((reason as Error).message).toBe("Already served today.");
    }

    const dbCount = await handle.client.mealRecord.count({
      where: {
        studentId: fixture.studentA.id,
        mealTypeId: 2,
        status: "SERVED",
      },
    });
    expect(dbCount).toBe(1);
  });

  it("never reports success or commits a partial record when the database transaction fails (NFR-REL-02, 06)", async () => {
    const ownerCtx = await requireAuth(handle.client, fixture.ownerA.token);
    const staffCtx = await requireAuth(handle.client, fixture.staffA.token);

    await recordPayment(handle.client, ownerCtx, {
      contractId: fixture.contractA.id,
      amount: "1500.00",
      method: "CASH",
      moneyReceived: true,
    });

    const brokenHandle = createDatabaseHandle(
      "postgresql://cafeteria:wrong@127.0.0.1:5999/nonexistent",
    );

    try {
      await expect(
        recordMeal(
          brokenHandle.client,
          staffCtx,
          { studentId: fixture.studentA.id, mealTypeId: 2 },
          new Date("2026-12-15T12:00:00.000Z"),
        ),
      ).rejects.toThrow();

      const dbCount = await handle.client.mealRecord.count({
        where: { studentId: fixture.studentA.id },
      });
      expect(dbCount).toBe(0);
    } finally {
      await brokenHandle.disconnect();
    }
  });

  it("blocks cross-cafeteria meal recording (AT-12)", async () => {
    const staffACtx = await requireAuth(handle.client, fixture.staffA.token);
    await expect(
      recordMeal(
        handle.client,
        staffACtx,
        { studentId: fixture.studentB.id, mealTypeId: 2 },
        new Date("2026-12-15T12:00:00.000Z"),
      ),
    ).rejects.toBeInstanceOf(NotFoundError);
  });
});
