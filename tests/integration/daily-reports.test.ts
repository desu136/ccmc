import "dotenv/config";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { seedTwoCafeteriasFixture } from "./fixtures/two-cafeterias";
import { activateContract, createDraftContract } from "@/features/contracts/service";
import { recordMeal, voidMealRecord } from "@/features/meals/service";
import { recordPayment } from "@/features/payments/service";
import { getDailyMealReport } from "@/features/reports/service";
import { registerStudent } from "@/features/students/service";
import { requireAuth } from "@/lib/auth-guard";
import { createDatabaseHandle, type DatabaseHandle } from "@/lib/db";
import { getTestDatabaseUrl } from "@/lib/env";
import { ForbiddenError } from "@/lib/errors";

describe("Daily reports service (PostgreSQL integration)", () => {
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

  it("returns counts by meal type, excludes voided records, paginates served students, and isolates cafeterias (FR-REP-01..04, AT-11, AT-12)", async () => {
    const ownerACtx = await requireAuth(handle.client, fixture.ownerA.token);
    const staffACtx = await requireAuth(handle.client, fixture.staffA.token);
    const ownerBCtx = await requireAuth(handle.client, fixture.ownerB.token);

    // 2026-12-16T21:30:00.000Z is 2026-12-17 00:30 EAT (Africa/Addis_Ababa)
    const afterAddisMidnight = new Date("2026-12-16T21:30:00.000Z");

    // STAFF is forbidden from reports (IMPL-01)
    await expect(
      getDailyMealReport(handle.client, staffACtx, {}, afterAddisMidnight),
    ).rejects.toBeInstanceOf(ForbiddenError);

    // Pay student A's contract (LUNCH=2)
    await recordPayment(handle.client, ownerACtx, {
      contractId: fixture.contractA.id,
      amount: "1500.00",
      method: "CASH",
      moneyReceived: true,
    });

    // Register a second student in Cafeteria A with BREAKFAST(1) and LUNCH(2)
    const student2 = await registerStudent(handle.client, ownerACtx, {
      fullName: "Second Student",
    });
    const contract2 = await createDraftContract(handle.client, ownerACtx, {
      studentId: student2.id,
      startDate: "2026-12-01",
      endDate: "2026-12-31",
      totalAmount: "1000.00",
      mealTypeIds: [1, 2],
    });
    await activateContract(handle.client, ownerACtx, contract2.id);
    await recordPayment(handle.client, ownerACtx, {
      contractId: contract2.id,
      amount: "1000.00",
      method: "CASH",
      moneyReceived: true,
    });

    // Record Lunch for Student A and Student 2, Breakfast for Student 2, and void Student A's Lunch
    const lunchA = await recordMeal(
      handle.client,
      staffACtx,
      { studentId: fixture.studentA.id, mealTypeId: 2 },
      afterAddisMidnight,
    );
    await voidMealRecord(
      handle.client,
      ownerACtx,
      { mealRecordId: lunchA.mealRecordId, reason: "Recorded in error" },
      afterAddisMidnight,
    );
    await recordMeal(
      handle.client,
      staffACtx,
      { studentId: student2.id, mealTypeId: 2 },
      afterAddisMidnight,
    );
    await recordMeal(
      handle.client,
      staffACtx,
      { studentId: student2.id, mealTypeId: 1 },
      afterAddisMidnight,
    );

    // Default date uses Africa/Addis_Ababa -> 2026-12-17
    const lunchReport = await getDailyMealReport(
      handle.client,
      ownerACtx,
      { meal: "LUNCH", page: 1, pageSize: 1 },
      afterAddisMidnight,
    );

    expect(lunchReport.serviceDate).toBe("2026-12-17");
    expect(lunchReport.totalServed).toBe(2);
    expect(lunchReport.counts.map((c) => ({ code: c.code, count: c.count }))).toEqual([
      { code: "BREAKFAST", count: 1 },
      { code: "LUNCH", count: 1 },
      { code: "DINNER", count: 0 },
    ]);
    expect(lunchReport.servedStudents.total).toBe(1);
    expect(lunchReport.servedStudents.items[0]?.studentId).toBe(student2.id);

    // Empty date returns zero counts and empty list (UC-06)
    const emptyReport = await getDailyMealReport(
      handle.client,
      ownerACtx,
      { serviceDate: "2026-12-10", meal: "DINNER" },
      afterAddisMidnight,
    );
    expect(emptyReport.totalServed).toBe(0);
    expect(emptyReport.servedStudents.items).toEqual([]);

    // Cafeteria B sees zero for Cafeteria A's meals (AT-12)
    const cafeteriaBReport = await getDailyMealReport(
      handle.client,
      ownerBCtx,
      { serviceDate: "2026-12-17", meal: "LUNCH" },
      afterAddisMidnight,
    );
    expect(cafeteriaBReport.totalServed).toBe(0);
    expect(cafeteriaBReport.servedStudents.items).toEqual([]);
  });
});
