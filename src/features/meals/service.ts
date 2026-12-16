import type { PrismaClient, StudentStatus } from "@/generated/prisma/client";
import type { AuthContext } from "@/lib/auth-guard";
import { ForbiddenError, NotFoundError, ValidationError } from "@/lib/errors";
import { hasPermission } from "@/lib/permissions";
import { getServiceDate, getServiceDateString } from "@/lib/time";
import { formatStudentNumber } from "@/features/students/format";
import { studentIdSchema } from "@/features/students/schema";
import {
  evaluateStudentEligibility,
  type ContractSummaryForEligibility,
  type MealEligibilityDecision,
} from "@/features/meals/eligibility";

export interface StudentEligibilityDto {
  student: {
    id: string;
    studentNumber: string;
    fullName: string;
    phone: string | null;
    status: StudentStatus;
  };
  serviceDate: string;
  currencyCode: string;
  contractSummary: ContractSummaryForEligibility | null;
  meals: MealEligibilityDecision[];
}

/**
 * Loads eligibility inputs in minimal cafeteria-scoped queries (authorize first,
 * then checks 1–6 of SRS 9.2) and evaluates breakfast, lunch, and dinner availability.
 */
export async function getStudentEligibility(
  client: PrismaClient,
  ctx: AuthContext,
  studentId: string,
  now: Date = new Date(),
): Promise<StudentEligibilityDto> {
  // Authorize first (IMPL-08) before revealing whether a student exists
  if (!hasPermission(ctx.role, "eligibility:read")) {
    throw new ForbiddenError();
  }

  const parsedId = studentIdSchema.safeParse(studentId);
  if (!parsedId.success) {
    throw new ValidationError("Invalid student ID.");
  }

  const serviceDateString = getServiceDateString(ctx.cafeteria.timezone, now);
  const serviceDate = getServiceDate(ctx.cafeteria.timezone, now);

  const [mealTypes, student] = await Promise.all([
    client.mealType.findMany({
      where: { isActive: true },
      orderBy: { sortOrder: "asc" },
      select: { id: true, code: true, name: true },
    }),
    client.student.findFirst({
      where: { id: parsedId.data, cafeteriaId: ctx.cafeteria.id },
      select: {
        id: true,
        studentNumber: true,
        fullName: true,
        phone: true,
        status: true,
        contracts: {
          orderBy: [{ startDate: "desc" }, { createdAt: "desc" }],
          select: {
            id: true,
            startDate: true,
            endDate: true,
            totalAmount: true,
            status: true,
            meals: { select: { mealTypeId: true } },
            payments: { select: { amount: true, status: true } },
          },
        },
        mealRecords: {
          where: {
            cafeteriaId: ctx.cafeteria.id,
            serviceDate,
            status: "SERVED",
          },
          select: { mealTypeId: true },
        },
      },
    }),
  ]);

  if (!student) {
    throw new NotFoundError();
  }

  const evaluation = evaluateStudentEligibility({
    serviceDate: serviceDateString,
    studentStatus: student.status,
    mealTypes,
    contracts: student.contracts.map((c) => ({
      id: c.id,
      startDate: c.startDate,
      endDate: c.endDate,
      totalAmount: c.totalAmount,
      status: c.status,
      mealTypeIds: c.meals.map((m) => m.mealTypeId),
      payments: c.payments,
    })),
    servedMealTypeIdsToday: new Set(student.mealRecords.map((r) => r.mealTypeId)),
  });

  return {
    student: {
      id: student.id,
      studentNumber: formatStudentNumber(student.studentNumber),
      fullName: student.fullName,
      phone: student.phone,
      status: student.status,
    },
    serviceDate: evaluation.serviceDate,
    currencyCode: ctx.cafeteria.currencyCode,
    contractSummary: evaluation.contractSummary,
    meals: evaluation.meals,
  };
}
