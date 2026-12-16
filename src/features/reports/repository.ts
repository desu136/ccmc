import type { MealTypeCode, Prisma, PrismaClient } from "@/generated/prisma/client";

type DbClient = PrismaClient | Prisma.TransactionClient;

export interface ActiveMealTypeRow {
  id: number;
  code: MealTypeCode;
  name: string;
}

const SERVED_STUDENT_SELECT = {
  id: true,
  studentId: true,
  servedAt: true,
  student: {
    select: {
      id: true,
      studentNumber: true,
      fullName: true,
      status: true,
    },
  },
  servedBy: {
    select: {
      id: true,
      fullName: true,
    },
  },
} as const satisfies Prisma.MealRecordSelect;

export type ServedStudentRow = Prisma.MealRecordGetPayload<{
  select: typeof SERVED_STUDENT_SELECT;
}>;

/** Lists active meal types ordered for display (Breakfast, Lunch, Dinner). */
export async function listActiveMealTypes(client: DbClient): Promise<ActiveMealTypeRow[]> {
  return client.mealType.findMany({
    where: { isActive: true },
    orderBy: { sortOrder: "asc" },
    select: {
      id: true,
      code: true,
      name: true,
    },
  });
}

/**
 * Counts non-voided (SERVED) meal records grouped by meal type for a single
 * cafeteria and service date (FR-REP-01, FR-REP-03).
 */
export async function countServedMealsByType(
  client: DbClient,
  cafeteriaId: string,
  serviceDate: Date,
): Promise<Map<number, number>> {
  const grouped = await client.mealRecord.groupBy({
    by: ["mealTypeId"],
    where: {
      cafeteriaId,
      serviceDate,
      status: "SERVED",
    },
    _count: {
      _all: true,
    },
  });

  const counts = new Map<number, number>();
  for (const row of grouped) {
    counts.set(row.mealTypeId, row._count._all);
  }
  return counts;
}

/**
 * Lists paginated served students (excluding VOIDED records) for one cafeteria,
 * service date, and meal type (FR-REP-02, FR-REP-03).
 */
export async function listServedStudentsByMealType(
  client: DbClient,
  params: {
    cafeteriaId: string;
    serviceDate: Date;
    mealTypeId: number;
    skip: number;
    take: number;
  },
): Promise<{ items: ServedStudentRow[]; total: number }> {
  const where: Prisma.MealRecordWhereInput = {
    cafeteriaId: params.cafeteriaId,
    serviceDate: params.serviceDate,
    mealTypeId: params.mealTypeId,
    status: "SERVED",
  };

  const [items, total] = await Promise.all([
    client.mealRecord.findMany({
      where,
      orderBy: [{ servedAt: "desc" }],
      skip: params.skip,
      take: params.take,
      select: SERVED_STUDENT_SELECT,
    }),
    client.mealRecord.count({ where }),
  ]);

  return { items, total };
}
