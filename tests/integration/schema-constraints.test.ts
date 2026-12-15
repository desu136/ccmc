import "dotenv/config";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { seedDatabase } from "../../prisma/seed-lib";
import { createDatabaseHandle, type DatabaseHandle } from "@/lib/db";
import { getTestDatabaseUrl } from "@/lib/env";

describe("PostgreSQL schema constraints and integrity", () => {
  let handle: DatabaseHandle;
  let cafeteriaId: string;
  let otherCafeteriaId: string;
  let ownerId: string;
  let studentId: string;
  let otherStudentId: string;
  let otherCafeteriaStudentId: string;

  beforeAll(() => {
    handle = createDatabaseHandle(getTestDatabaseUrl());
  });

  beforeEach(async () => {
    await handle.client.$executeRawUnsafe(
      `TRUNCATE TABLE meal_records, payments, contract_meals, contracts, students, sessions, cafeteria_memberships, users, cafeterias, meal_types RESTART IDENTITY CASCADE`,
    );

    const seeded = await seedDatabase(handle.client, {
      cafeteriaName: "Primary Cafeteria",
      ownerName: "Owner",
      ownerEmail: "owner@primary.local",
      ownerPassword: "StrongPassword123!",
    });

    cafeteriaId = seeded.cafeteria.id;
    ownerId = seeded.owner.id;

    const otherCafeteria = await handle.client.cafeteria.create({
      data: { name: "Other Cafeteria" },
    });
    otherCafeteriaId = otherCafeteria.id;

    const s1 = await handle.client.student.create({
      data: { cafeteriaId, fullName: "Abebe Bikila" },
    });
    const s2 = await handle.client.student.create({
      data: { cafeteriaId, fullName: "Tigist Assefa" },
    });
    const sOther = await handle.client.student.create({
      data: { cafeteriaId: otherCafeteriaId, fullName: "Other Student" },
    });

    studentId = s1.id;
    otherStudentId = s2.id;
    otherCafeteriaStudentId = sOther.id;
  });

  afterAll(async () => {
    await handle.disconnect();
  });

  it("enforces case-insensitive unique user emails", async () => {
    await expect(
      handle.client.user.create({
        data: {
          fullName: "Duplicate Owner",
          email: "OWNER@PRIMARY.LOCAL",
          passwordHash: "hash",
        },
      }),
    ).rejects.toThrow();
  });

  it("rejects empty student names and generates unique student numbers concurrently", async () => {
    await expect(
      handle.client.student.create({
        data: { cafeteriaId, fullName: "   " },
      }),
    ).rejects.toThrow();

    const created = await Promise.all([
      handle.client.student.create({ data: { cafeteriaId, fullName: "Student A" } }),
      handle.client.student.create({ data: { cafeteriaId, fullName: "Student B" } }),
      handle.client.student.create({ data: { cafeteriaId, fullName: "Student C" } }),
    ]);

    const numbers = new Set(created.map((s) => s.studentNumber));
    expect(numbers.size).toBe(3);

    await expect(
      handle.client.student.create({
        data: {
          cafeteriaId,
          fullName: "Duplicate Number",
          studentNumber: created[0]!.studentNumber,
        },
      }),
    ).rejects.toThrow();
  });

  it("creates the pg_trgm GIN index for partial student name search", async () => {
    const indexes = await handle.client.$queryRaw<Array<{ indexdef: string }>>`
      SELECT indexdef
      FROM pg_indexes
      WHERE tablename = 'students' AND indexname = 'students_full_name_trgm_idx'
    `;

    expect(indexes).toHaveLength(1);
    expect(indexes[0]?.indexdef.toLowerCase()).toContain("gin");
    expect(indexes[0]?.indexdef.toLowerCase()).toContain("gin_trgm_ops");
  });

  it("rejects invalid contract date ranges, non-positive amounts, and overlapping ACTIVE contracts", async () => {
    await expect(
      handle.client.contract.create({
        data: {
          cafeteriaId,
          studentId,
          startDate: new Date("2026-12-20T00:00:00.000Z"),
          endDate: new Date("2026-12-10T00:00:00.000Z"),
          totalAmount: "1500.00",
          status: "DRAFT",
          createdById: ownerId,
        },
      }),
    ).rejects.toThrow();

    await expect(
      handle.client.contract.create({
        data: {
          cafeteriaId,
          studentId,
          startDate: new Date("2026-12-01T00:00:00.000Z"),
          endDate: new Date("2026-12-31T00:00:00.000Z"),
          totalAmount: "0.00",
          status: "DRAFT",
          createdById: ownerId,
        },
      }),
    ).rejects.toThrow();

    await handle.client.contract.create({
      data: {
        cafeteriaId,
        studentId,
        startDate: new Date("2026-12-01T00:00:00.000Z"),
        endDate: new Date("2026-12-15T00:00:00.000Z"),
        totalAmount: "1500.00",
        status: "ACTIVE",
        createdById: ownerId,
      },
    });

    // Overlapping on inclusive boundary (2026-12-15) must fail
    await expect(
      handle.client.contract.create({
        data: {
          cafeteriaId,
          studentId,
          startDate: new Date("2026-12-15T00:00:00.000Z"),
          endDate: new Date("2026-12-31T00:00:00.000Z"),
          totalAmount: "1500.00",
          status: "ACTIVE",
          createdById: ownerId,
        },
      }),
    ).rejects.toThrow();

    // Adjacent non-overlapping ACTIVE contract succeeds
    const adjacent = await handle.client.contract.create({
      data: {
        cafeteriaId,
        studentId,
        startDate: new Date("2026-12-16T00:00:00.000Z"),
        endDate: new Date("2026-12-31T00:00:00.000Z"),
        totalAmount: "1500.00",
        status: "ACTIVE",
        createdById: ownerId,
      },
    });
    expect(adjacent.status).toBe("ACTIVE");
  });

  it("enforces composite foreign keys for cafeteria and student consistency", async () => {
    // Contract referencing a student from another cafeteria must fail
    await expect(
      handle.client.contract.create({
        data: {
          cafeteriaId,
          studentId: otherCafeteriaStudentId,
          startDate: new Date("2026-12-01T00:00:00.000Z"),
          endDate: new Date("2026-12-31T00:00:00.000Z"),
          totalAmount: "1500.00",
          status: "ACTIVE",
          createdById: ownerId,
        },
      }),
    ).rejects.toThrow();

    const contract = await handle.client.contract.create({
      data: {
        cafeteriaId,
        studentId,
        startDate: new Date("2026-12-01T00:00:00.000Z"),
        endDate: new Date("2026-12-31T00:00:00.000Z"),
        totalAmount: "1500.00",
        status: "ACTIVE",
        createdById: ownerId,
        meals: { create: [{ mealTypeId: 2 }] }, // LUNCH only
      },
    });

    // Payment with mismatched cafeteria_id must fail
    await expect(
      handle.client.payment.create({
        data: {
          cafeteriaId: otherCafeteriaId,
          contractId: contract.id,
          amount: "500.00",
          method: "CASH",
          status: "CONFIRMED",
        },
      }),
    ).rejects.toThrow();

    // Meal record for a different student than the contract's student must fail
    await expect(
      handle.client.mealRecord.create({
        data: {
          cafeteriaId,
          studentId: otherStudentId,
          contractId: contract.id,
          mealTypeId: 2,
          serviceDate: new Date("2026-12-15T00:00:00.000Z"),
          servedById: ownerId,
        },
      }),
    ).rejects.toThrow();

    // Meal record for a meal type not in contract_meals (BREAKFAST=1) must fail
    await expect(
      handle.client.mealRecord.create({
        data: {
          cafeteriaId,
          studentId,
          contractId: contract.id,
          mealTypeId: 1,
          serviceDate: new Date("2026-12-15T00:00:00.000Z"),
          servedById: ownerId,
        },
      }),
    ).rejects.toThrow();
  });

  it("rejects non-positive payments and refunds without a reason", async () => {
    const contract = await handle.client.contract.create({
      data: {
        cafeteriaId,
        studentId,
        startDate: new Date("2026-12-01T00:00:00.000Z"),
        endDate: new Date("2026-12-31T00:00:00.000Z"),
        totalAmount: "1000.00",
        status: "ACTIVE",
        createdById: ownerId,
      },
    });

    await expect(
      handle.client.payment.create({
        data: {
          cafeteriaId,
          contractId: contract.id,
          amount: "0.00",
          method: "CASH",
          status: "PENDING",
        },
      }),
    ).rejects.toThrow();

    await expect(
      handle.client.payment.create({
        data: {
          cafeteriaId,
          contractId: contract.id,
          amount: "500.00",
          method: "CASH",
          status: "REFUNDED",
          refundReason: "   ",
        },
      }),
    ).rejects.toThrow();
  });

  it("prevents duplicate SERVED meal records, enforces void reason, and allows replacement after VOIDED", async () => {
    const contract = await handle.client.contract.create({
      data: {
        cafeteriaId,
        studentId,
        startDate: new Date("2026-12-01T00:00:00.000Z"),
        endDate: new Date("2026-12-31T00:00:00.000Z"),
        totalAmount: "1500.00",
        status: "ACTIVE",
        createdById: ownerId,
        meals: { create: [{ mealTypeId: 2 }] },
      },
    });

    const serviceDate = new Date("2026-12-15T00:00:00.000Z");

    const served = await handle.client.mealRecord.create({
      data: {
        cafeteriaId,
        studentId,
        contractId: contract.id,
        mealTypeId: 2,
        serviceDate,
        servedById: ownerId,
        status: "SERVED",
      },
    });

    // Second SERVED record for same student + mealType + serviceDate must fail
    await expect(
      handle.client.mealRecord.create({
        data: {
          cafeteriaId,
          studentId,
          contractId: contract.id,
          mealTypeId: 2,
          serviceDate,
          servedById: ownerId,
          status: "SERVED",
        },
      }),
    ).rejects.toThrow();

    // Voiding without a reason must fail
    await expect(
      handle.client.mealRecord.update({
        where: { id: served.id },
        data: { status: "VOIDED", voidReason: "   ", voidedById: ownerId, voidedAt: new Date() },
      }),
    ).rejects.toThrow();

    // Voiding with a reason succeeds, and allows a replacement SERVED record
    await handle.client.mealRecord.update({
      where: { id: served.id },
      data: {
        status: "VOIDED",
        voidReason: "Wrong student tapped",
        voidedById: ownerId,
        voidedAt: new Date(),
      },
    });

    const replacement = await handle.client.mealRecord.create({
      data: {
        cafeteriaId,
        studentId,
        contractId: contract.id,
        mealTypeId: 2,
        serviceDate,
        servedById: ownerId,
        status: "SERVED",
      },
    });
    expect(replacement.status).toBe("SERVED");
  });
});
