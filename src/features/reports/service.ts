import type { MealTypeCode, PrismaClient, StudentStatus } from "@/generated/prisma/client";
import type { AuthContext } from "@/lib/auth-guard";
import { ForbiddenError, ValidationError } from "@/lib/errors";
import { hasPermission } from "@/lib/permissions";
import { getServiceDateString } from "@/lib/time";
import { formatStudentNumber } from "@/features/students/format";
import {
  countServedMealsByType,
  listActiveMealTypes,
  listServedStudentsByMealType,
} from "@/features/reports/repository";
import { dailyReportQuerySchema } from "@/features/reports/schema";

export interface DailyMealCountDto {
  mealTypeId: number;
  code: MealTypeCode;
  name: string;
  count: number;
}

export interface DailyServedStudentDto {
  mealRecordId: string;
  studentId: string;
  studentNumber: string;
  studentName: string;
  studentStatus: StudentStatus;
  servedAt: Date;
  servedByName: string;
}

export interface DailyMealReportDto {
  serviceDate: string;
  timezone: string;
  counts: DailyMealCountDto[];
  totalServed: number;
  selectedMeal: {
    mealTypeId: number;
    code: MealTypeCode;
    name: string;
  };
  servedStudents: {
    items: DailyServedStudentDto[];
    total: number;
    page: number;
    pageSize: number;
  };
}

/**
 * Returns daily meal counts (Breakfast, Lunch, Dinner) and a paginated list of
 * served students for the selected meal type, defaulting to today in the
 * cafeteria's configured timezone and excluding VOIDED records (FR-REP-01..04, UC-06, AT-11).
 */
export async function getDailyMealReport(
  client: PrismaClient,
  ctx: AuthContext,
  rawQuery?: {
    serviceDate?: unknown;
    meal?: unknown;
    page?: unknown;
    pageSize?: unknown;
  },
  now: Date = new Date(),
): Promise<DailyMealReportDto> {
  if (!hasPermission(ctx.role, "reports:daily")) {
    throw new ForbiddenError();
  }

  const parsed = dailyReportQuerySchema.safeParse(rawQuery ?? {});
  if (!parsed.success) {
    throw new ValidationError(parsed.error.issues[0]?.message ?? "Invalid report query.");
  }

  const serviceDateString =
    parsed.data.serviceDate ?? getServiceDateString(ctx.cafeteria.timezone, now);
  const serviceDate = new Date(`${serviceDateString}T00:00:00.000Z`);
  const { meal: requestedMealCode, page, pageSize } = parsed.data;
  const skip = (page - 1) * pageSize;

  const [mealTypes, countMap] = await Promise.all([
    listActiveMealTypes(client),
    countServedMealsByType(client, ctx.cafeteria.id, serviceDate),
  ]);

  const counts: DailyMealCountDto[] = mealTypes.map((mt) => ({
    mealTypeId: mt.id,
    code: mt.code,
    name: mt.name,
    count: countMap.get(mt.id) ?? 0,
  }));

  const totalServed = counts.reduce((sum, item) => sum + item.count, 0);
  const selectedMealType = mealTypes.find((mt) => mt.code === requestedMealCode) ?? mealTypes[0];

  if (!selectedMealType) {
    throw new ValidationError("No active meal types are configured.");
  }

  const servedResult = await listServedStudentsByMealType(client, {
    cafeteriaId: ctx.cafeteria.id,
    serviceDate,
    mealTypeId: selectedMealType.id,
    skip,
    take: pageSize,
  });

  return {
    serviceDate: serviceDateString,
    timezone: ctx.cafeteria.timezone,
    counts,
    totalServed,
    selectedMeal: {
      mealTypeId: selectedMealType.id,
      code: selectedMealType.code,
      name: selectedMealType.name,
    },
    servedStudents: {
      items: servedResult.items.map((row) => ({
        mealRecordId: row.id,
        studentId: row.student.id,
        studentNumber: formatStudentNumber(row.student.studentNumber),
        studentName: row.student.fullName,
        studentStatus: row.student.status,
        servedAt: row.servedAt,
        servedByName: row.servedBy.fullName,
      })),
      total: servedResult.total,
      page,
      pageSize,
    },
  };
}
