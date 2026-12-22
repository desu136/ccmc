import { z } from "zod";
import { MembershipRole, type PrismaClient } from "../src/generated/prisma/client.js";
import { hashPassword } from "../src/lib/password.js";

export const DEFAULT_SEED_CONFIG = {
  cafeteriaName: "Main Campus Cafeteria",
  ownerName: "Cafeteria Owner",
  ownerEmail: "owner@cafeteria.local",
  ownerPassword: "ChangeMe123!",
} as const;

export const seedConfigSchema = z.object({
  cafeteriaName: z.string().trim().min(1).default(DEFAULT_SEED_CONFIG.cafeteriaName),
  ownerName: z.string().trim().min(1).default(DEFAULT_SEED_CONFIG.ownerName),
  ownerEmail: z
    .string()
    .trim()
    .email()
    .transform((email) => email.toLowerCase()),
  ownerPassword: z.string().min(8, "Owner password must be at least 8 characters"),
});

export type SeedConfig = z.infer<typeof seedConfigSchema>;

/** Parses seed configuration from optional CLI flags, falling back to DEFAULT_SEED_CONFIG. */
export function parseSeedConfigFromArgs(args: string[] = process.argv.slice(2)): SeedConfig {
  const values: Record<string, string> = {};
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (!arg || !arg.startsWith("--")) continue;
    const eqIndex = arg.indexOf("=");
    if (eqIndex !== -1) {
      values[arg.slice(2, eqIndex)] = arg.slice(eqIndex + 1);
    } else if (i + 1 < args.length && args[i + 1] !== undefined) {
      values[arg.slice(2)] = args[i + 1]!;
      i += 1;
    }
  }

  return seedConfigSchema.parse({
    cafeteriaName: values.cafeteria ?? DEFAULT_SEED_CONFIG.cafeteriaName,
    ownerName: values.name ?? DEFAULT_SEED_CONFIG.ownerName,
    ownerEmail: values.email ?? DEFAULT_SEED_CONFIG.ownerEmail,
    ownerPassword: values.password ?? DEFAULT_SEED_CONFIG.ownerPassword,
  });
}

/**
 * Idempotently seeds one cafeteria and one OWNER account.
 * Safe to execute multiple times without duplicating rows.
 */
export async function seedDatabase(client: PrismaClient, config: SeedConfig) {
  const passwordHash = await hashPassword(config.ownerPassword);

  return client.$transaction(async (tx) => {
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
