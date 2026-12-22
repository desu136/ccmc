import type { PrismaClient, StudentStatus } from "@/generated/prisma/client";
import type { AuthContext } from "@/lib/auth-guard";
import { ForbiddenError, ValidationError } from "@/lib/errors";
import { toMoneyString, type MoneyInput } from "@/lib/money";
import { hasPermission } from "@/lib/permissions";
import { formatStudentNumber, parseStudentNumberQuery } from "@/features/students/format";
import {
  createStudentInCafeteria,
  findStudentDetailInCafeteria,
  listStudentsInCafeteria,
  searchStudentsInCafeteria,
  setStudentStatusInCafeteria,
  updateStudentInCafeteria,
} from "@/features/students/repository";
import {
  createStudentSchema,
  listStudentsQuerySchema,
  searchStudentsSchema,
  studentIdSchema,
  studentStatusUpdateSchema,
  updateStudentSchema,
} from "@/features/students/schema";

export interface StudentSummaryDto {
  id: string;
  studentNumber: string;
  fullName: string;
  phone: string | null;
  balance: string;
  currencyCode: string;
  status: StudentStatus;
  createdAt: Date;
  updatedAt: Date;
}

export interface StudentDetailDto extends StudentSummaryDto {
  transactionCount: number;
}

function toSummaryDto(
  row: {
    id: string;
    studentNumber: bigint;
    fullName: string;
    phone: string | null;
    balance: MoneyInput;
    status: StudentStatus;
    createdAt: Date;
    updatedAt: Date;
  },
  currencyCode: string,
): StudentSummaryDto {
  return {
    id: row.id,
    studentNumber: formatStudentNumber(row.studentNumber),
    fullName: row.fullName,
    phone: row.phone,
    balance: toMoneyString(row.balance),
    currencyCode,
    status: row.status,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function assertStudentReadPermission(ctx: AuthContext): void {
  if (!hasPermission(ctx.role, "students:read")) {
    throw new ForbiddenError();
  }
}

function assertStudentWritePermission(ctx: AuthContext): void {
  if (!hasPermission(ctx.role, "students:write")) {
    throw new ForbiddenError();
  }
}

/** Lists or searches students in the authenticated cafeteria with optional status filter. */
export async function listStudents(
  client: PrismaClient,
  ctx: AuthContext,
  rawQuery?: {
    q?: unknown;
    status?: unknown;
    page?: unknown;
    pageSize?: unknown;
  },
): Promise<{
  items: StudentSummaryDto[];
  total: number;
  page: number;
  pageSize: number;
  hasMore: boolean;
}> {
  assertStudentReadPermission(ctx);

  const parsed = listStudentsQuerySchema.safeParse(rawQuery ?? {});
  if (!parsed.success) {
    throw new ValidationError(parsed.error.issues[0]?.message ?? "Invalid student query.");
  }

  const { q, status, page, pageSize } = parsed.data;
  const offset = (page - 1) * pageSize;
  const statusFilter = status === "ALL" ? undefined : status;

  if (q.length > 0) {
    const parsedStudentNumber = parseStudentNumberQuery(q);
    const { items, total } = await searchStudentsInCafeteria(client, ctx, {
      query: q,
      parsedStudentNumber,
      status: statusFilter,
      limit: pageSize,
      offset,
    });
    return {
      items: items.map((item) => toSummaryDto(item, ctx.cafeteria.currencyCode)),
      total,
      page,
      pageSize,
      hasMore: offset + items.length < total,
    };
  }

  const { items, total } = await listStudentsInCafeteria(client, ctx, {
    status: statusFilter,
    limit: pageSize,
    offset,
  });

  return {
    items: items.map((item) => toSummaryDto(item, ctx.cafeteria.currencyCode)),
    total,
    page,
    pageSize,
    hasMore: offset + items.length < total,
  };
}

/** Retrieves a single student's details, current balance, and transaction count. */
export async function getStudentDetail(
  client: PrismaClient,
  ctx: AuthContext,
  studentId: string,
): Promise<StudentDetailDto> {
  assertStudentReadPermission(ctx);

  const parsedId = studentIdSchema.safeParse(studentId);
  if (!parsedId.success) {
    throw new ValidationError("Invalid student ID.");
  }

  const row = await findStudentDetailInCafeteria(client, ctx, parsedId.data);
  return {
    ...toSummaryDto(row, ctx.cafeteria.currencyCode),
    transactionCount: row._count.balanceTransactions,
  };
}

/** Registers a new student with required full name and optional phone number. */
export async function registerStudent(
  client: PrismaClient,
  ctx: AuthContext,
  input: { fullName: string; phone?: string },
): Promise<StudentSummaryDto> {
  assertStudentWritePermission(ctx);

  const parsed = createStudentSchema.safeParse(input);
  if (!parsed.success) {
    throw new ValidationError(parsed.error.issues[0]?.message ?? "Invalid student details.");
  }

  const created = await createStudentInCafeteria(client, ctx, parsed.data);
  return toSummaryDto(created, ctx.cafeteria.currencyCode);
}

/** Updates an existing student's full name and optional phone number. */
export async function editStudent(
  client: PrismaClient,
  ctx: AuthContext,
  studentId: string,
  input: { fullName: string; phone?: string },
): Promise<StudentDetailDto> {
  assertStudentWritePermission(ctx);

  const parsedId = studentIdSchema.safeParse(studentId);
  if (!parsedId.success) {
    throw new ValidationError("Invalid student ID.");
  }

  const parsed = updateStudentSchema.safeParse(input);
  if (!parsed.success) {
    throw new ValidationError(parsed.error.issues[0]?.message ?? "Invalid student details.");
  }

  const updated = await updateStudentInCafeteria(client, ctx, parsedId.data, parsed.data);
  return {
    ...toSummaryDto(updated, ctx.cafeteria.currencyCode),
    transactionCount: updated._count.balanceTransactions,
  };
}

/** Updates a student's ACTIVE/INACTIVE status while preserving balance and ledger history. */
export async function updateStudentStatus(
  client: PrismaClient,
  ctx: AuthContext,
  studentId: string,
  input: { status: StudentStatus },
): Promise<StudentDetailDto> {
  assertStudentWritePermission(ctx);

  const parsedId = studentIdSchema.safeParse(studentId);
  if (!parsedId.success) {
    throw new ValidationError("Invalid student ID.");
  }

  const parsedStatus = studentStatusUpdateSchema.safeParse(input);
  if (!parsedStatus.success) {
    throw new ValidationError(parsedStatus.error.issues[0]?.message ?? "Invalid student status.");
  }

  const updated = await setStudentStatusInCafeteria(
    client,
    ctx,
    parsedId.data,
    parsedStatus.data.status,
  );
  return {
    ...toSummaryDto(updated, ctx.cafeteria.currencyCode),
    transactionCount: updated._count.balanceTransactions,
  };
}

/** Deactivates a student (sets status to INACTIVE) while preserving all historical records. */
export async function deactivateStudent(
  client: PrismaClient,
  ctx: AuthContext,
  studentId: string,
): Promise<StudentDetailDto> {
  return updateStudentStatus(client, ctx, studentId, { status: "INACTIVE" });
}

/** Reactivates a student (sets status to ACTIVE). */
export async function reactivateStudent(
  client: PrismaClient,
  ctx: AuthContext,
  studentId: string,
): Promise<StudentDetailDto> {
  return updateStudentStatus(client, ctx, studentId, { status: "ACTIVE" });
}

/** Searches students by exact ID or partial name with pagination. */
export async function searchStudents(
  client: PrismaClient,
  ctx: AuthContext,
  input: { q: string; status?: "ALL" | "ACTIVE" | "INACTIVE"; page?: number; pageSize?: number },
): Promise<{
  items: StudentSummaryDto[];
  total: number;
  page: number;
  pageSize: number;
  hasMore: boolean;
}> {
  if (!hasPermission(ctx.role, "students:search")) {
    throw new ForbiddenError();
  }

  const parsed = searchStudentsSchema.safeParse(input);
  if (!parsed.success) {
    throw new ValidationError(parsed.error.issues[0]?.message ?? "Invalid search query.");
  }

  const { q, status, page, pageSize } = parsed.data;
  const offset = (page - 1) * pageSize;
  const parsedStudentNumber = parseStudentNumberQuery(q);
  const statusFilter = status === "ALL" ? undefined : status;

  const { items, total } = await searchStudentsInCafeteria(client, ctx, {
    query: q,
    parsedStudentNumber,
    status: statusFilter,
    limit: pageSize,
    offset,
  });

  return {
    items: items.map((item) => toSummaryDto(item, ctx.cafeteria.currencyCode)),
    total,
    page,
    pageSize,
    hasMore: offset + items.length < total,
  };
}
