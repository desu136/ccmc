import type { PrismaClient } from "../../../src/generated/prisma/client.js";
import { loginWithPassword } from "../../../src/features/auth/service.js";
import { hashPassword } from "../../../src/lib/password.js";

export const FIXTURE_PASSWORD = "FixturePassword123!";

/**
 * Truncates all tables and seeds two isolated cafeterias (Cafeteria A and Cafeteria B),
 * each with an OWNER and one student for tenant-isolation and balance tests.
 */
export async function seedTwoCafeteriasFixture(client: PrismaClient) {
  await client.$executeRawUnsafe(
    `TRUNCATE TABLE balance_transactions, students, sessions, cafeteria_memberships, users, cafeterias RESTART IDENTITY CASCADE`,
  );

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
      { cafeteriaId: cafeteriaB.id, userId: ownerB.id, role: "OWNER" },
    ],
  });

  const studentA = await client.student.create({
    data: { cafeteriaId: cafeteriaA.id, fullName: "Alpha Student", status: "ACTIVE" },
  });
  const studentB = await client.student.create({
    data: { cafeteriaId: cafeteriaB.id, fullName: "Beta Student", status: "ACTIVE" },
  });

  const [ownerALogin, ownerBLogin] = await Promise.all([
    loginWithPassword(client, { email: ownerA.email, password: FIXTURE_PASSWORD }),
    loginWithPassword(client, { email: ownerB.email, password: FIXTURE_PASSWORD }),
  ]);

  if (!ownerALogin.ok || !ownerBLogin.ok) {
    throw new Error("Failed to log in fixture users");
  }

  return {
    cafeteriaA,
    cafeteriaB,
    ownerA: { user: ownerA, token: ownerALogin.token },
    ownerB: { user: ownerB, token: ownerBLogin.token },
    studentA,
    studentB,
  };
}
