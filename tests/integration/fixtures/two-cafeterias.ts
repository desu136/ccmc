import type { PrismaClient } from "@/generated/prisma/client";
import { INITIAL_MEAL_TYPES } from "../../../prisma/seed-lib";
import { loginWithPassword } from "@/features/auth/service";
import { hashPassword } from "@/lib/password";

export const FIXTURE_PASSWORD = "FixturePassword123!";

/**
 * Truncates all tables and seeds two isolated cafeterias (Cafeteria A and Cafeteria B),
 * with an OWNER and STAFF in Cafeteria A, an OWNER in Cafeteria B, and one student + contract
 * in each cafeteria for tenant-isolation and RBAC tests.
 */
export async function seedTwoCafeteriasFixture(client: PrismaClient) {
  await client.$executeRawUnsafe(
    `TRUNCATE TABLE meal_records, payments, contract_meals, contracts, students, sessions, cafeteria_memberships, users, cafeterias, meal_types RESTART IDENTITY CASCADE`,
  );

  for (const mealType of INITIAL_MEAL_TYPES) {
    await client.mealType.create({
      data: {
        id: mealType.id,
        code: mealType.code,
        name: mealType.name,
        isActive: true,
        sortOrder: mealType.sortOrder,
      },
    });
  }

  const passwordHash = await hashPassword(FIXTURE_PASSWORD);

  const cafeteriaA = await client.cafeteria.create({
    data: { name: "Cafeteria Alpha", timezone: "Africa/Addis_Ababa", currencyCode: "ETB" },
  });
  const cafeteriaB = await client.cafeteria.create({
    data: { name: "Cafeteria Beta", timezone: "Africa/Addis_Ababa", currencyCode: "ETB" },
  });

  const ownerA = await client.user.create({
    data: {
      fullName: "Alpha Owner",
      email: "owner-a@cafeteria.test",
      passwordHash,
      isActive: true,
    },
  });
  const staffA = await client.user.create({
    data: {
      fullName: "Alpha Staff",
      email: "staff-a@cafeteria.test",
      passwordHash,
      isActive: true,
    },
  });
  const ownerB = await client.user.create({
    data: {
      fullName: "Beta Owner",
      email: "owner-b@cafeteria.test",
      passwordHash,
      isActive: true,
    },
  });

  await client.cafeteriaMembership.createMany({
    data: [
      { cafeteriaId: cafeteriaA.id, userId: ownerA.id, role: "OWNER" },
      { cafeteriaId: cafeteriaA.id, userId: staffA.id, role: "STAFF" },
      { cafeteriaId: cafeteriaB.id, userId: ownerB.id, role: "OWNER" },
    ],
  });

  const studentA = await client.student.create({
    data: { cafeteriaId: cafeteriaA.id, fullName: "Alpha Student", status: "ACTIVE" },
  });
  const studentB = await client.student.create({
    data: { cafeteriaId: cafeteriaB.id, fullName: "Beta Student", status: "ACTIVE" },
  });

  const contractA = await client.contract.create({
    data: {
      cafeteriaId: cafeteriaA.id,
      studentId: studentA.id,
      startDate: new Date("2026-12-01T00:00:00.000Z"),
      endDate: new Date("2026-12-31T00:00:00.000Z"),
      totalAmount: "1500.00",
      status: "ACTIVE",
      createdById: ownerA.id,
      meals: { create: [{ mealTypeId: 2 }] },
    },
  });
  const contractB = await client.contract.create({
    data: {
      cafeteriaId: cafeteriaB.id,
      studentId: studentB.id,
      startDate: new Date("2026-12-01T00:00:00.000Z"),
      endDate: new Date("2026-12-31T00:00:00.000Z"),
      totalAmount: "1500.00",
      status: "ACTIVE",
      createdById: ownerB.id,
      meals: { create: [{ mealTypeId: 2 }] },
    },
  });

  const [ownerALogin, staffALogin, ownerBLogin] = await Promise.all([
    loginWithPassword(client, { email: ownerA.email, password: FIXTURE_PASSWORD }),
    loginWithPassword(client, { email: staffA.email, password: FIXTURE_PASSWORD }),
    loginWithPassword(client, { email: ownerB.email, password: FIXTURE_PASSWORD }),
  ]);

  if (!ownerALogin.ok || !staffALogin.ok || !ownerBLogin.ok) {
    throw new Error("Failed to log in fixture users");
  }

  return {
    cafeteriaA,
    cafeteriaB,
    ownerA: { user: ownerA, token: ownerALogin.token },
    staffA: { user: staffA, token: staffALogin.token },
    ownerB: { user: ownerB, token: ownerBLogin.token },
    studentA,
    studentB,
    contractA,
    contractB,
  };
}
