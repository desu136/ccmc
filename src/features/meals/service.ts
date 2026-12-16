import type {
  ContractStatus,
  MealRecordStatus,
  MealTypeCode,
  PrismaClient,
  StudentStatus,
} from "@/generated/prisma/client";
import type { AuthContext } from "@/lib/auth-guard";
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from "@/lib/errors";
import { hasPermission } from "@/lib/permissions";
import { formatDateOnly, getServiceDate, getServiceDateString } from "@/lib/time";
import { formatStudentNumber } from "@/features/students/format";
import { studentIdSchema } from "@/features/students/schema";
import {
  evaluateStudentEligibility,
  type ContractSummaryForEligibility,
  type MealEligibilityDecision,
} from "@/features/meals/eligibility";
import {
  findMealRecordById,
  listDateMealRecords,
  listStudentMealRecords,
  markMealRecordVoided,
  type MealHistoryRow,
} from "@/features/meals/repository";
import {
  mealHistoryQuerySchema,
  recordMealSchema,
  voidMealSchema,
  type VoidMealInput,
} from "@/features/meals/schema";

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

export interface RecordedMealDto {
  mealRecordId: string;
  studentId: string;
  studentNumber: string;
  studentName: string;
  contractId: string;
  mealTypeId: number;
  mealTypeCode: MealTypeCode;
  mealTypeName: string;
  serviceDate: string;
  servedAt: Date;
}

interface LockedStudentRow {
  id: string;
  student_number: bigint;
  full_name: string;
  status: StudentStatus;
}

interface LockedContractRow {
  id: string;
  start_date: Date;
  end_date: Date;
  total_amount: { toFixed(dp?: number): string; toString(): string };
  status: ContractStatus;
}

function isUniqueMealViolation(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const err = error as { code?: string; message?: string; cause?: { code?: string } };
  const code = err.code ?? err.cause?.code;
  if (code === "P2002" || code === "23505") {
    return true;
  }
  return (
    typeof err.message === "string" && err.message.includes("meal_records_one_served_per_day_key")
  );
}

/**
 * Atomically records a served meal in a single database transaction:
 * 1. Authorizes `meals:record` and computes `serviceDate` in the cafeteria timezone.
 * 2. Locks the student row and all student contract rows (`FOR UPDATE`).
 * 3. Reruns the Task 11 eligibility engine inside the transaction.
 * 4. Inserts the `SERVED` meal record, turning any partial unique-index violation
 *    into a clean `"Already served today."` conflict error.
 */
export async function recordMeal(
  client: PrismaClient,
  ctx: AuthContext,
  input: { studentId: string; mealTypeId: number },
  now: Date = new Date(),
): Promise<RecordedMealDto> {
  if (!hasPermission(ctx.role, "meals:record")) {
    throw new ForbiddenError();
  }

  const parsed = recordMealSchema.safeParse(input);
  if (!parsed.success) {
    throw new ValidationError(parsed.error.issues[0]?.message ?? "Invalid meal request.");
  }

  const { studentId, mealTypeId } = parsed.data;
  const serviceDateString = getServiceDateString(ctx.cafeteria.timezone, now);
  const serviceDate = getServiceDate(ctx.cafeteria.timezone, now);

  try {
    return await client.$transaction(async (tx) => {
      const lockedStudents = await tx.$queryRaw<LockedStudentRow[]>`
        SELECT id, student_number, full_name, status
        FROM students
        WHERE id = ${studentId}::uuid
          AND cafeteria_id = ${ctx.cafeteria.id}::uuid
        FOR UPDATE
      `;
      const student = lockedStudents[0];
      if (!student) {
        throw new NotFoundError();
      }

      const lockedContracts = await tx.$queryRaw<LockedContractRow[]>`
        SELECT id, start_date, end_date, total_amount, status
        FROM contracts
        WHERE student_id = ${student.id}::uuid
          AND cafeteria_id = ${ctx.cafeteria.id}::uuid
        ORDER BY start_date DESC, created_at DESC
        FOR UPDATE
      `;

      const contractIds = lockedContracts.map((c) => c.id);

      const [mealTypes, contractMeals, payments, servedToday] = await Promise.all([
        tx.mealType.findMany({
          where: { isActive: true },
          orderBy: { sortOrder: "asc" },
          select: { id: true, code: true, name: true },
        }),
        contractIds.length > 0
          ? tx.contractMeal.findMany({
              where: { contractId: { in: contractIds } },
              select: { contractId: true, mealTypeId: true },
            })
          : Promise.resolve([]),
        contractIds.length > 0
          ? tx.payment.findMany({
              where: { contractId: { in: contractIds }, cafeteriaId: ctx.cafeteria.id },
              select: { contractId: true, amount: true, status: true },
            })
          : Promise.resolve([]),
        tx.mealRecord.findMany({
          where: {
            cafeteriaId: ctx.cafeteria.id,
            studentId: student.id,
            serviceDate,
            status: "SERVED",
          },
          select: { mealTypeId: true },
        }),
      ]);

      const requestedMealType = mealTypes.find((m) => m.id === mealTypeId);
      if (!requestedMealType) {
        throw new ValidationError("Selected meal type is invalid or inactive.");
      }

      const mealsByContract = new Map<string, number[]>();
      for (const row of contractMeals) {
        const list = mealsByContract.get(row.contractId) ?? [];
        list.push(row.mealTypeId);
        mealsByContract.set(row.contractId, list);
      }

      const paymentsByContract = new Map<
        string,
        Array<{
          amount: { toFixed(dp?: number): string; toString(): string };
          status: "PENDING" | "CONFIRMED" | "FAILED" | "REFUNDED";
        }>
      >();
      for (const p of payments) {
        const list = paymentsByContract.get(p.contractId) ?? [];
        list.push({ amount: p.amount, status: p.status });
        paymentsByContract.set(p.contractId, list);
      }

      const evaluation = evaluateStudentEligibility({
        serviceDate: serviceDateString,
        studentStatus: student.status,
        mealTypes,
        contracts: lockedContracts.map((c) => ({
          id: c.id,
          startDate: c.start_date,
          endDate: c.end_date,
          totalAmount: c.total_amount,
          status: c.status,
          mealTypeIds: mealsByContract.get(c.id) ?? [],
          payments: paymentsByContract.get(c.id) ?? [],
        })),
        servedMealTypeIdsToday: new Set(servedToday.map((r) => r.mealTypeId)),
      });

      const decision = evaluation.meals.find((m) => m.mealTypeId === mealTypeId);
      if (!decision) {
        throw new ValidationError("Selected meal type is unavailable.");
      }

      if (decision.status === "SERVED") {
        throw new ConflictError("Already served today.");
      }

      if (decision.status !== "AVAILABLE" || !evaluation.applicableContractId) {
        throw new ConflictError(decision.reasonMessage);
      }

      const inserted = await tx.mealRecord.create({
        data: {
          cafeteriaId: ctx.cafeteria.id,
          studentId: student.id,
          contractId: evaluation.applicableContractId,
          mealTypeId: requestedMealType.id,
          serviceDate,
          servedAt: now,
          servedById: ctx.user.id,
          status: "SERVED",
        },
      });

      return {
        mealRecordId: inserted.id,
        studentId: student.id,
        studentNumber: formatStudentNumber(student.student_number),
        studentName: student.full_name,
        contractId: evaluation.applicableContractId,
        mealTypeId: requestedMealType.id,
        mealTypeCode: requestedMealType.code,
        mealTypeName: requestedMealType.name,
        serviceDate: serviceDateString,
        servedAt: inserted.servedAt,
      };
    });
  } catch (error) {
    if (isUniqueMealViolation(error)) {
      throw new ConflictError("Already served today.");
    }
    throw error;
  }
}

export interface MealHistoryItemDto {
  id: string;
  studentId: string;
  studentNumber: string;
  studentName: string;
  studentStatus: StudentStatus;
  contractId: string;
  mealTypeId: number;
  mealTypeCode: MealTypeCode;
  mealTypeName: string;
  serviceDate: string;
  servedAt: Date;
  servedByName: string;
  status: MealRecordStatus;
  voidedAt: Date | null;
  voidedByName: string | null;
  voidReason: string | null;
}

export interface MealHistoryPageDto {
  items: MealHistoryItemDto[];
  total: number;
  page: number;
  pageSize: number;
  serviceDate: string | null;
}

function toMealHistoryDto(row: MealHistoryRow): MealHistoryItemDto {
  return {
    id: row.id,
    studentId: row.student.id,
    studentNumber: formatStudentNumber(row.student.studentNumber),
    studentName: row.student.fullName,
    studentStatus: row.student.status,
    contractId: row.contractId,
    mealTypeId: row.mealType.id,
    mealTypeCode: row.mealType.code,
    mealTypeName: row.mealType.name,
    serviceDate: formatDateOnly(row.serviceDate),
    servedAt: row.servedAt,
    servedByName: row.servedBy.fullName,
    status: row.status,
    voidedAt: row.voidedAt,
    voidedByName: row.voidedBy?.fullName ?? null,
    voidReason: row.voidReason,
  };
}

/**
 * Lists paginated meal history (SERVED and VOIDED) for one student in the
 * caller's cafeteria (FR-HIST-01, NFR-REL-03).
 */
export async function listStudentMealHistory(
  client: PrismaClient,
  ctx: AuthContext,
  studentId: string,
  rawQuery?: { page?: unknown; pageSize?: unknown },
): Promise<MealHistoryPageDto> {
  if (!hasPermission(ctx.role, "meals:history")) {
    throw new ForbiddenError();
  }

  const parsedId = studentIdSchema.safeParse(studentId);
  if (!parsedId.success) {
    throw new ValidationError("Invalid student ID.");
  }

  const parsedQuery = mealHistoryQuerySchema.safeParse(rawQuery ?? {});
  if (!parsedQuery.success) {
    throw new ValidationError(parsedQuery.error.issues[0]?.message ?? "Invalid history query.");
  }

  const student = await client.student.findFirst({
    where: { id: parsedId.data, cafeteriaId: ctx.cafeteria.id },
    select: { id: true },
  });
  if (!student) {
    throw new NotFoundError();
  }

  const { page, pageSize } = parsedQuery.data;
  const skip = (page - 1) * pageSize;

  const result = await listStudentMealRecords(client, {
    cafeteriaId: ctx.cafeteria.id,
    studentId: student.id,
    skip,
    take: pageSize,
  });

  return {
    items: result.items.map(toMealHistoryDto),
    total: result.total,
    page,
    pageSize,
    serviceDate: null,
  };
}

/**
 * Lists paginated meal records (SERVED and VOIDED) for a selected service date
 * in the caller's cafeteria, defaulting to today in the cafeteria's timezone (FR-HIST-02).
 */
export async function listDateMealHistory(
  client: PrismaClient,
  ctx: AuthContext,
  rawQuery?: { serviceDate?: unknown; page?: unknown; pageSize?: unknown },
  now: Date = new Date(),
): Promise<MealHistoryPageDto> {
  if (!hasPermission(ctx.role, "meals:history")) {
    throw new ForbiddenError();
  }

  const parsedQuery = mealHistoryQuerySchema.safeParse(rawQuery ?? {});
  if (!parsedQuery.success) {
    throw new ValidationError(parsedQuery.error.issues[0]?.message ?? "Invalid history query.");
  }

  const serviceDateString =
    parsedQuery.data.serviceDate ?? getServiceDateString(ctx.cafeteria.timezone, now);
  const serviceDate = new Date(`${serviceDateString}T00:00:00.000Z`);
  const { page, pageSize } = parsedQuery.data;
  const skip = (page - 1) * pageSize;

  const result = await listDateMealRecords(client, {
    cafeteriaId: ctx.cafeteria.id,
    serviceDate,
    skip,
    take: pageSize,
  });

  return {
    items: result.items.map(toMealHistoryDto),
    total: result.total,
    page,
    pageSize,
    serviceDate: serviceDateString,
  };
}

/**
 * Voids an incorrectly recorded meal with a required reason while preserving
 * the original record and preventing double-voiding (FR-HIST-03, FR-HIST-04, BR-13, NFR-REL-04).
 */
export async function voidMealRecord(
  client: PrismaClient,
  ctx: AuthContext,
  input: VoidMealInput,
  now: Date = new Date(),
): Promise<MealHistoryItemDto> {
  if (!hasPermission(ctx.role, "meals:void")) {
    throw new ForbiddenError();
  }

  const parsed = voidMealSchema.safeParse(input);
  if (!parsed.success) {
    throw new ValidationError(parsed.error.issues[0]?.message ?? "Invalid void request.");
  }

  const { mealRecordId, reason } = parsed.data;

  return client.$transaction(async (tx) => {
    const existing = await findMealRecordById(tx, ctx.cafeteria.id, mealRecordId);
    if (!existing) {
      throw new NotFoundError();
    }

    if (existing.status === "VOIDED") {
      throw new ConflictError("This meal record has already been voided.");
    }

    const updated = await markMealRecordVoided(tx, {
      cafeteriaId: ctx.cafeteria.id,
      mealRecordId,
      voidedById: ctx.user.id,
      voidedAt: now,
      voidReason: reason,
    });

    if (!updated) {
      throw new ConflictError("This meal record has already been voided.");
    }

    return toMealHistoryDto(updated);
  });
}
