import type { Prisma, PrismaClient } from "@/generated/prisma/client";

type DbClient = PrismaClient | Prisma.TransactionClient;

const MEAL_HISTORY_SELECT = {
  id: true,
  cafeteriaId: true,
  studentId: true,
  contractId: true,
  mealTypeId: true,
  serviceDate: true,
  servedAt: true,
  status: true,
  voidedAt: true,
  voidReason: true,
  student: {
    select: {
      id: true,
      studentNumber: true,
      fullName: true,
      status: true,
    },
  },
  mealType: {
    select: {
      id: true,
      code: true,
      name: true,
    },
  },
  servedBy: {
    select: {
      id: true,
      fullName: true,
    },
  },
  voidedBy: {
    select: {
      id: true,
      fullName: true,
    },
  },
} as const satisfies Prisma.MealRecordSelect;

export type MealHistoryRow = Prisma.MealRecordGetPayload<{
  select: typeof MEAL_HISTORY_SELECT;
}>;

/**
 * Lists paginated meal records (both SERVED and VOIDED) for a student within the
 * given cafeteria, ordered newest service date and served timestamp first.
 */
export async function listStudentMealRecords(
  client: DbClient,
  params: {
    cafeteriaId: string;
    studentId: string;
    skip: number;
    take: number;
  },
): Promise<{ items: MealHistoryRow[]; total: number }> {
  const where: Prisma.MealRecordWhereInput = {
    cafeteriaId: params.cafeteriaId,
    studentId: params.studentId,
  };

  const [items, total] = await Promise.all([
    client.mealRecord.findMany({
      where,
      orderBy: [{ serviceDate: "desc" }, { servedAt: "desc" }],
      skip: params.skip,
      take: params.take,
      select: MEAL_HISTORY_SELECT,
    }),
    client.mealRecord.count({ where }),
  ]);

  return { items, total };
}

/**
 * Lists paginated meal records (both SERVED and VOIDED) for a specific service
 * date within the given cafeteria, ordered newest served timestamp first.
 */
export async function listDateMealRecords(
  client: DbClient,
  params: {
    cafeteriaId: string;
    serviceDate: Date;
    skip: number;
    take: number;
  },
): Promise<{ items: MealHistoryRow[]; total: number }> {
  const where: Prisma.MealRecordWhereInput = {
    cafeteriaId: params.cafeteriaId,
    serviceDate: params.serviceDate,
  };

  const [items, total] = await Promise.all([
    client.mealRecord.findMany({
      where,
      orderBy: [{ servedAt: "desc" }],
      skip: params.skip,
      take: params.take,
      select: MEAL_HISTORY_SELECT,
    }),
    client.mealRecord.count({ where }),
  ]);

  return { items, total };
}

/** Finds a single cafeteria-scoped meal record for voiding. */
export async function findMealRecordById(
  client: DbClient,
  cafeteriaId: string,
  mealRecordId: string,
): Promise<MealHistoryRow | null> {
  return client.mealRecord.findFirst({
    where: {
      id: mealRecordId,
      cafeteriaId,
    },
    select: MEAL_HISTORY_SELECT,
  });
}

/**
 * Atomically transitions a SERVED meal record to VOIDED, storing voidedById,
 * voidedAt, and voidReason while keeping all original meal details intact.
 * Returns null if the record was already voided concurrently.
 */
export async function markMealRecordVoided(
  client: DbClient,
  params: {
    cafeteriaId: string;
    mealRecordId: string;
    voidedById: string;
    voidedAt: Date;
    voidReason: string;
  },
): Promise<MealHistoryRow | null> {
  const updated = await client.mealRecord.updateMany({
    where: {
      id: params.mealRecordId,
      cafeteriaId: params.cafeteriaId,
      status: "SERVED",
    },
    data: {
      status: "VOIDED",
      voidedById: params.voidedById,
      voidedAt: params.voidedAt,
      voidReason: params.voidReason,
    },
  });

  if (updated.count === 0) {
    return null;
  }

  return findMealRecordById(client, params.cafeteriaId, params.mealRecordId);
}
