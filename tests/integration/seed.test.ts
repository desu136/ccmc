import "dotenv/config";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { seedDatabase } from "../../prisma/seed-lib";
import { createDatabaseHandle, type DatabaseHandle } from "@/lib/db";
import { getTestDatabaseUrl } from "@/lib/env";
import { verifyPassword } from "@/lib/password";

describe("Database seed idempotency", () => {
  let handle: DatabaseHandle;

  beforeAll(() => {
    handle = createDatabaseHandle(getTestDatabaseUrl());
  });

  beforeEach(async () => {
    await handle.client.$executeRawUnsafe(
      `TRUNCATE TABLE meal_records, payments, contract_meals, contracts, students, sessions, cafeteria_memberships, users, cafeterias, meal_types RESTART IDENTITY CASCADE`,
    );
  });

  afterAll(async () => {
    await handle.disconnect();
  });

  it("seeds meal types, one cafeteria, and one owner, and is safe to run twice", async () => {
    const config = {
      cafeteriaName: "Test Campus Cafeteria",
      ownerName: "Test Owner",
      ownerEmail: "Owner@TestCafeteria.local",
      ownerPassword: "StrongPassword123!",
    };

    const first = await seedDatabase(handle.client, {
      ...config,
      ownerEmail: config.ownerEmail.toLowerCase(),
    });
    const second = await seedDatabase(handle.client, {
      ...config,
      ownerEmail: config.ownerEmail.toLowerCase(),
    });

    expect(second.cafeteria.id).toBe(first.cafeteria.id);
    expect(second.owner.id).toBe(first.owner.id);

    const [mealTypeCount, cafeteriaCount, userCount, membershipCount] = await Promise.all([
      handle.client.mealType.count(),
      handle.client.cafeteria.count(),
      handle.client.user.count(),
      handle.client.cafeteriaMembership.count(),
    ]);

    expect(mealTypeCount).toBe(3);
    expect(cafeteriaCount).toBe(1);
    expect(userCount).toBe(1);
    expect(membershipCount).toBe(1);
    expect(first.cafeteria.timezone).toBe("Africa/Addis_Ababa");
    expect(first.cafeteria.currencyCode).toBe("ETB");
    await expect(verifyPassword(config.ownerPassword, second.owner.passwordHash)).resolves.toBe(
      true,
    );
  });
});
