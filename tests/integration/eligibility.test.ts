import "dotenv/config";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { seedTwoCafeteriasFixture } from "./fixtures/two-cafeterias";
import { getStudentEligibility } from "@/features/meals/service";
import { recordPayment } from "@/features/payments/service";
import { requireAuth } from "@/lib/auth-guard";
import { createDatabaseHandle, type DatabaseHandle } from "@/lib/db";
import { getTestDatabaseUrl } from "@/lib/env";
import { NotFoundError } from "@/lib/errors";

describe("Eligibility service (PostgreSQL integration)", () => {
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

  it("allows STAFF and OWNER to check eligibility and respects Addis Ababa midnight boundary", async () => {
    const ownerCtx = await requireAuth(handle.client, fixture.ownerA.token);
    const staffCtx = await requireAuth(handle.client, fixture.staffA.token);

    // Unpaid contract initially blocks all meals
    const unpaid = await getStudentEligibility(
      handle.client,
      staffCtx,
      fixture.studentA.id,
      new Date("2026-12-31T20:59:59.000Z"),
    );
    expect(unpaid.serviceDate).toBe("2026-12-31");
    expect(unpaid.meals.every((m) => m.reasonCode === "CONTRACT_UNPAID")).toBe(true);

    // Pay contract in full
    await recordPayment(handle.client, ownerCtx, {
      contractId: fixture.contractA.id,
      amount: "1500.00",
      method: "CASH",
      moneyReceived: true,
    });

    // At 20:59:59Z -> 23:59:59 EAT on 2026-12-31 (inclusive endDate -> LUNCH AVAILABLE)
    const beforeMidnight = await getStudentEligibility(
      handle.client,
      staffCtx,
      fixture.studentA.id,
      new Date("2026-12-31T20:59:59.000Z"),
    );
    expect(beforeMidnight.serviceDate).toBe("2026-12-31");
    expect(beforeMidnight.meals.find((m) => m.code === "LUNCH")?.status).toBe("AVAILABLE");
    expect(beforeMidnight.meals.find((m) => m.code === "BREAKFAST")?.reasonCode).toBe(
      "MEAL_NOT_INCLUDED",
    );

    // At 21:00:00Z -> 00:00:00 EAT on 2027-01-01 (past endDate -> CONTRACT_EXPIRED)
    const afterMidnight = await getStudentEligibility(
      handle.client,
      staffCtx,
      fixture.studentA.id,
      new Date("2026-12-31T21:00:00.000Z"),
    );
    expect(afterMidnight.serviceDate).toBe("2027-01-01");
    expect(afterMidnight.meals.every((m) => m.reasonCode === "CONTRACT_EXPIRED")).toBe(true);
  });

  it("ignores VOIDED meal records and blocks cross-cafeteria students (AT-12)", async () => {
    const ownerCtx = await requireAuth(handle.client, fixture.ownerA.token);
    const staffCtx = await requireAuth(handle.client, fixture.staffA.token);

    await recordPayment(handle.client, ownerCtx, {
      contractId: fixture.contractA.id,
      amount: "1500.00",
      method: "CASH",
      moneyReceived: true,
    });

    const serviceNow = new Date("2026-12-15T12:00:00.000Z");
    await handle.client.mealRecord.create({
      data: {
        cafeteriaId: fixture.cafeteriaA.id,
        studentId: fixture.studentA.id,
        contractId: fixture.contractA.id,
        mealTypeId: 2,
        serviceDate: new Date("2026-12-15T00:00:00.000Z"),
        servedById: ownerCtx.user.id,
        status: "VOIDED",
        voidReason: "Tapped wrong student",
        voidedById: ownerCtx.user.id,
        voidedAt: serviceNow,
      },
    });

    const result = await getStudentEligibility(
      handle.client,
      staffCtx,
      fixture.studentA.id,
      serviceNow,
    );
    expect(result.meals.find((m) => m.code === "LUNCH")?.status).toBe("AVAILABLE");

    await expect(
      getStudentEligibility(handle.client, staffCtx, fixture.studentB.id, serviceNow),
    ).rejects.toBeInstanceOf(NotFoundError);
  });
});
