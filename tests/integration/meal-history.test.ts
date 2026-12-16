import "dotenv/config";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { seedTwoCafeteriasFixture } from "./fixtures/two-cafeterias";
import { cancelContract } from "@/features/contracts/service";
import {
  listDateMealHistory,
  listStudentMealHistory,
  recordMeal,
  voidMealRecord,
} from "@/features/meals/service";
import { recordPayment } from "@/features/payments/service";
import { deactivateStudent } from "@/features/students/service";
import { requireAuth } from "@/lib/auth-guard";
import { createDatabaseHandle, type DatabaseHandle } from "@/lib/db";
import { getTestDatabaseUrl } from "@/lib/env";
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from "@/lib/errors";

describe("Meal history and voiding service (PostgreSQL integration)", () => {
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

  it("records, lists by student and date, voids with reason, prevents double-void, and allows replacement (FR-HIST-01..05, AT-10)", async () => {
    const ownerCtx = await requireAuth(handle.client, fixture.ownerA.token);
    const staffCtx = await requireAuth(handle.client, fixture.staffA.token);
    const now = new Date("2026-12-16T09:30:00.000Z"); // 12:30 EAT on 2026-12-16

    await recordPayment(handle.client, ownerCtx, {
      contractId: fixture.contractA.id,
      amount: "1500.00",
      method: "CASH",
      moneyReceived: true,
    });

    const firstMeal = await recordMeal(
      handle.client,
      staffCtx,
      {
        studentId: fixture.studentA.id,
        mealTypeId: 2,
      },
      now,
    );

    // STAFF cannot access meal history or void endpoints (IMPL-01)
    await expect(
      listStudentMealHistory(handle.client, staffCtx, fixture.studentA.id),
    ).rejects.toBeInstanceOf(ForbiddenError);
    await expect(
      voidMealRecord(handle.client, staffCtx, {
        mealRecordId: firstMeal.mealRecordId,
        reason: "Staff should not void",
      }),
    ).rejects.toBeInstanceOf(ForbiddenError);

    // Blank reason rejected
    await expect(
      voidMealRecord(handle.client, ownerCtx, {
        mealRecordId: firstMeal.mealRecordId,
        reason: "   ",
      }),
    ).rejects.toBeInstanceOf(ValidationError);

    // OWNER voids the meal with a required reason
    const voidedAt = new Date("2026-12-16T09:35:00.000Z");
    const voided = await voidMealRecord(
      handle.client,
      ownerCtx,
      {
        mealRecordId: firstMeal.mealRecordId,
        reason: "Wrong student clicked",
      },
      voidedAt,
    );

    expect(voided.status).toBe("VOIDED");
    expect(voided.voidReason).toBe("Wrong student clicked");
    expect(voided.voidedByName).toBe(ownerCtx.user.fullName);
    expect(voided.servedByName).toBe(staffCtx.user.fullName);
    expect(voided.serviceDate).toBe("2026-12-16");

    // Cannot be voided twice
    await expect(
      voidMealRecord(handle.client, ownerCtx, {
        mealRecordId: firstMeal.mealRecordId,
        reason: "Second attempt",
      }),
    ).rejects.toBeInstanceOf(ConflictError);

    // Replacement meal can now be recorded through normal eligibility flow (FR-HIST-05)
    const replacementAt = new Date("2026-12-16T09:40:00.000Z");
    const replacement = await recordMeal(
      handle.client,
      staffCtx,
      {
        studentId: fixture.studentA.id,
        mealTypeId: 2,
      },
      replacementAt,
    );
    expect(replacement.mealRecordId).not.toBe(firstMeal.mealRecordId);

    // Both VOIDED and SERVED rows remain visible in student and date history
    const studentHistory = await listStudentMealHistory(
      handle.client,
      ownerCtx,
      fixture.studentA.id,
    );
    expect(studentHistory.total).toBe(2);
    expect(studentHistory.items.map((item) => item.status)).toEqual(["SERVED", "VOIDED"]);

    const dateHistory = await listDateMealHistory(
      handle.client,
      ownerCtx,
      { serviceDate: "2026-12-16" },
      now,
    );
    expect(dateHistory.total).toBe(2);
    expect(dateHistory.items.map((item) => item.id)).toEqual([
      replacement.mealRecordId,
      firstMeal.mealRecordId,
    ]);
  });

  it("enforces tenant isolation and preserves history after student deactivation and contract cancellation (NFR-REL-03, AT-12)", async () => {
    const ownerACtx = await requireAuth(handle.client, fixture.ownerA.token);
    const ownerBCtx = await requireAuth(handle.client, fixture.ownerB.token);
    const now = new Date("2026-12-16T09:30:00.000Z");

    await recordPayment(handle.client, ownerACtx, {
      contractId: fixture.contractA.id,
      amount: "1500.00",
      method: "CASH",
      moneyReceived: true,
    });

    const served = await recordMeal(
      handle.client,
      ownerACtx,
      {
        studentId: fixture.studentA.id,
        mealTypeId: 2,
      },
      now,
    );

    // Cross-cafeteria access behaves as NotFoundError
    await expect(
      listStudentMealHistory(handle.client, ownerBCtx, fixture.studentA.id),
    ).rejects.toBeInstanceOf(NotFoundError);
    await expect(
      voidMealRecord(handle.client, ownerBCtx, {
        mealRecordId: served.mealRecordId,
        reason: "Cross-tenant attempt",
      }),
    ).rejects.toBeInstanceOf(NotFoundError);

    // Deactivate student and cancel contract; history remains intact
    await cancelContract(handle.client, ownerACtx, fixture.contractA.id);
    await deactivateStudent(handle.client, ownerACtx, fixture.studentA.id);

    const history = await listStudentMealHistory(handle.client, ownerACtx, fixture.studentA.id);
    expect(history.total).toBe(1);
    expect(history.items[0]?.id).toBe(served.mealRecordId);
    expect(history.items[0]?.status).toBe("SERVED");
  });
});
