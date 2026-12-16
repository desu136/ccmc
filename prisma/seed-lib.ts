import { z } from "zod";
import { MealTypeCode, MembershipRole, type PrismaClient } from "../src/generated/prisma/client";
import { hashPassword } from "../src/lib/password";

export const seedConfigSchema = z.object({
  cafeteriaName: z.string().trim().min(1).default("Main Campus Cafeteria"),
  ownerName: z.string().trim().min(1).default("Cafeteria Owner"),
  ownerEmail: z
    .string()
    .trim()
    .email()
    .transform((email) => email.toLowerCase()),
  ownerPassword: z.string().min(8, "SEED_OWNER_PASSWORD must be at least 8 characters"),
});

export type SeedConfig = z.infer<typeof seedConfigSchema>;

export const INITIAL_MEAL_TYPES: ReadonlyArray<{
  id: number;
  code: MealTypeCode;
  name: string;
  sortOrder: number;
}> = [
  { id: 1, code: MealTypeCode.BREAKFAST, name: "Breakfast", sortOrder: 1 },
  { id: 2, code: MealTypeCode.LUNCH, name: "Lunch", sortOrder: 2 },
  { id: 3, code: MealTypeCode.DINNER, name: "Dinner", sortOrder: 3 },
];

/** Parses seed configuration from environment variables. */
export function parseSeedConfigFromEnv(
  rawEnv: Record<string, string | undefined> = process.env,
): SeedConfig {
  return seedConfigSchema.parse({
    cafeteriaName: rawEnv.SEED_CAFETERIA_NAME || undefined,
    ownerName: rawEnv.SEED_OWNER_NAME || undefined,
    ownerEmail: rawEnv.SEED_OWNER_EMAIL,
    ownerPassword: rawEnv.SEED_OWNER_PASSWORD,
  });
}

/**
 * Idempotently seeds initial meal types, one cafeteria, and one OWNER account.
 * Safe to execute multiple times without duplicating rows.
 */
export async function seedDatabase(client: PrismaClient, config: SeedConfig) {
  const passwordHash = await hashPassword(config.ownerPassword);

  return client.$transaction(async (tx) => {
    for (const mealType of INITIAL_MEAL_TYPES) {
      await tx.mealType.upsert({
        where: { id: mealType.id },
        update: {
          code: mealType.code,
          name: mealType.name,
          isActive: true,
          sortOrder: mealType.sortOrder,
        },
        create: {
          id: mealType.id,
          code: mealType.code,
          name: mealType.name,
          isActive: true,
          sortOrder: mealType.sortOrder,
        },
      });
    }

    const existingCafeteria = await tx.cafeteria.findFirst({
      where: { name: config.cafeteriaName },
    });

    const cafeteria =
      existingCafeteria ??
      (await tx.cafeteria.create({
        data: {
          name: config.cafeteriaName,
          timezone: "Africa/Addis_Ababa",
          currencyCode: "ETB",
        },
      }));

    const owner = await tx.user.upsert({
      where: { email: config.ownerEmail },
      update: {
        fullName: config.ownerName,
        passwordHash,
        isActive: true,
      },
      create: {
        fullName: config.ownerName,
        email: config.ownerEmail,
        passwordHash,
        isActive: true,
      },
    });

    const membership = await tx.cafeteriaMembership.upsert({
      where: {
        cafeteriaId_userId: {
          cafeteriaId: cafeteria.id,
          userId: owner.id,
        },
      },
      update: {
        role: MembershipRole.OWNER,
      },
      create: {
        cafeteriaId: cafeteria.id,
        userId: owner.id,
        role: MembershipRole.OWNER,
      },
    });

    return { cafeteria, owner, membership };
  });
}
