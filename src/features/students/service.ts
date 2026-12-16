import type { PrismaClient, StudentStatus } from "@/generated/prisma/client";
import type { AuthContext } from "@/lib/auth-guard";
import { ForbiddenError, ValidationError } from "@/lib/errors";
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
  searchStudentsSchema,
  studentIdSchema,
  updateStudentSchema,
} from "@/features/students/schema";

export interface StudentSummaryDto {
  id: string;
  studentNumber: string;
  fullName: string;
  phone: string | null;
  status: StudentStatus;
  createdAt: Date;
  updatedAt: Date;
}

export interface StudentDetailDto extends StudentSummaryDto {
  contractCount: number;
  mealRecordCount: number;
}

function toSummaryDto(row: {
  id: string;
  studentNumber: bigint;
  fullName: string;
  phone: string | null;
  status: StudentStatus;
  createdAt: Date;
  updatedAt: Date;
}): StudentSummaryDto {
  return {
    id: row.id,
    studentNumber: formatStudentNumber(row.studentNumber),
    fullName: row.fullName,
    phone: row.phone,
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

/** Lists students in the authenticated cafeteria (paginated). */
export async function listStudents(
  client: PrismaClient,
  ctx: AuthContext,
  options: { page?: number; pageSize?: number } = {},
): Promise<{ items: StudentSummaryDto[]; total: number; page: number; pageSize: number }> {
  assertStudentReadPermission(ctx);

  const pageSize = Math.min(Math.max(options.pageSize ?? 25, 1), 100);
  const page = Math.max(options.page ?? 1, 1);
  const offset = (page - 1) * pageSize;

  const { items, total } = await listStudentsInCafeteria(client, ctx, {
    limit: pageSize,
    offset,
  });

  return {
    items: items.map(toSummaryDto),
    total,
    page,
    pageSize,
  };
}

/** Retrieves a single student's details and historical record counts. */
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
    ...toSummaryDto(row),
    contractCount: row._count.contracts,
    mealRecordCount: row._count.mealRecords,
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
  return toSummaryDto(created);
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
    ...toSummaryDto(updated),
    contractCount: updated._count.contracts,
    mealRecordCount: updated._count.mealRecords,
  };
}

/** Deactivates a student (sets status to INACTIVE) while preserving all historical records. */
export async function deactivateStudent(
  client: PrismaClient,
  ctx: AuthContext,
  studentId: string,
): Promise<StudentDetailDto> {
  assertStudentWritePermission(ctx);

  const parsedId = studentIdSchema.safeParse(studentId);
  if (!parsedId.success) {
    throw new ValidationError("Invalid student ID.");
  }

  const updated = await setStudentStatusInCafeteria(client, ctx, parsedId.data, "INACTIVE");
  return {
    ...toSummaryDto(updated),
    contractCount: updated._count.contracts,
    mealRecordCount: updated._count.mealRecords,
  };
}

/** Reactivates a student (sets status to ACTIVE). */
export async function reactivateStudent(
  client: PrismaClient,
  ctx: AuthContext,
  studentId: string,
): Promise<StudentDetailDto> {
  assertStudentWritePermission(ctx);

  const parsedId = studentIdSchema.safeParse(studentId);
  if (!parsedId.success) {
    throw new ValidationError("Invalid student ID.");
  }

  const updated = await setStudentStatusInCafeteria(client, ctx, parsedId.data, "ACTIVE");
  return {
    ...toSummaryDto(updated),
    contractCount: updated._count.contracts,
    mealRecordCount: updated._count.mealRecords,
  };
}

/** Searches students by exact ID or partial name with pagination (OWNER and STAFF). */
export async function searchStudents(
  client: PrismaClient,
  ctx: AuthContext,
  input: { q: string; page?: number; pageSize?: number },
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

  const { q, page, pageSize } = parsed.data;
  const offset = (page - 1) * pageSize;
  const parsedStudentNumber = parseStudentNumberQuery(q);

  const { items, total } = await searchStudentsInCafeteria(client, ctx, {
    query: q,
    parsedStudentNumber,
    limit: pageSize,
    offset,
  });

  return {
    items: items.map(toSummaryDto),
    total,
    page,
    pageSize,
    hasMore: offset + items.length < total,
  };
}
