import "dotenv/config";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { seedDatabase } from "../../prisma/seed-lib.js";
import { createDatabaseHandle, type DatabaseHandle } from "../../src/db/prisma.js";
import { getTestDatabaseUrl } from "../../src/config/env.js";

describe("PostgreSQL schema constraints and integrity", () => {
  let handle: DatabaseHandle;
  let cafeteriaId: string;
  let otherCafeteriaId: string;
  let ownerId: string;
  let otherCafeteriaStudentId: string;

  beforeAll(() => {
    handle = createDatabaseHandle(getTestDatabaseUrl());
  });

  beforeEach(async () => {
    await handle.client.$executeRawUnsafe(
      `TRUNCATE TABLE balance_transactions, students, sessions, cafeteria_memberships, users, cafeterias RESTART IDENTITY CASCADE`,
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

    const sOther = await handle.client.student.create({
      data: { cafeteriaId: otherCafeteriaId, fullName: "Other Student" },
    });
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

  it("rejects empty student names, initializes zero balance, and generates unique student numbers concurrently", async () => {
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
    for (const s of created) {
      expect(s.balance.toFixed(2)).toBe("0.00");
    }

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

  it("enforces composite foreign key so balance transactions match their student's cafeteria", async () => {
    await expect(
      handle.client.balanceTransaction.create({
        data: {
          cafeteriaId,
          studentId: otherCafeteriaStudentId,
          createdById: ownerId,
          type: "CREDIT",
          amount: "100.00",
        },
      }),
    ).rejects.toThrow();
  });
});
