import type { StudentStatus } from "@cafeteria/contracts";
import type { Prisma, PrismaClient } from "../../generated/prisma/client.js";
import type { AuthContext } from "../../middleware/auth.js";
import { assertTenantRecord, scopeWhereByCafeteria } from "../../lib/tenant.js";

export const STUDENT_LIST_SELECT = {
  id: true,
  studentNumber: true,
  fullName: true,
  phone: true,
  balance: true,
  status: true,
  createdAt: true,
  updatedAt: true,
} as const;

/** Lists students in the authenticated cafeteria with optional status filter, newest-first. */
export async function listStudentsInCafeteria(
  client: PrismaClient,
  ctx: AuthContext,
  options: {
    status?: StudentStatus;
    limit: number;
    offset: number;
  },
) {
  const where = scopeWhereByCafeteria(ctx, {
    ...(options.status ? { status: options.status } : {}),
  });

  const [items, total] = await Promise.all([
    client.student.findMany({
      where,
      select: STUDENT_LIST_SELECT,
      orderBy: [{ createdAt: "desc" }, { studentNumber: "desc" }],
      take: options.limit,
      skip: options.offset,
    }),
    client.student.count({ where }),
  ]);

  return { items, total };
}

/** Finds a student by ID within the authenticated cafeteria, including transaction count. */
export async function findStudentDetailInCafeteria(
  client: PrismaClient,
  ctx: AuthContext,
  studentId: string,
) {
  const record = await client.student.findFirst({
    where: scopeWhereByCafeteria(ctx, { id: studentId }),
    select: {
      ...STUDENT_LIST_SELECT,
      _count: {
        select: {
          balanceTransactions: true,
        },
      },
    },
  });

  return assertTenantRecord(record);
}

/** Creates a new student in the authenticated cafeteria with zero starting balance. */
export async function createStudentInCafeteria(
  client: PrismaClient,
  ctx: AuthContext,
  data: { fullName: string; phone: string | null },
) {
  return client.student.create({
    data: {
      cafeteriaId: ctx.cafeteria.id,
      fullName: data.fullName,
      phone: data.phone,
      status: "ACTIVE",
    },
    select: STUDENT_LIST_SELECT,
  });
}

/** Updates a student's fullName and phone within the authenticated cafeteria. */
export async function updateStudentInCafeteria(
  client: PrismaClient,
  ctx: AuthContext,
  studentId: string,
  data: { fullName: string; phone: string | null },
) {
  const updated = await client.student.updateMany({
    where: scopeWhereByCafeteria(ctx, { id: studentId }),
    data: {
      fullName: data.fullName,
      phone: data.phone,
    },
  });

  if (updated.count === 0) {
    assertTenantRecord(null);
  }

  return findStudentDetailInCafeteria(client, ctx, studentId);
}

/** Deactivates or reactivates a student within the authenticated cafeteria without deleting history. */
export async function setStudentStatusInCafeteria(
  client: PrismaClient,
  ctx: AuthContext,
  studentId: string,
  status: StudentStatus,
) {
  const updated = await client.student.updateMany({
    where: scopeWhereByCafeteria(ctx, { id: studentId }),
    data: { status },
  });

  if (updated.count === 0) {
    assertTenantRecord(null);
  }

  return findStudentDetailInCafeteria(client, ctx, studentId);
}

/**
 * Searches students within the authenticated cafeteria:
 * exact `(cafeteria_id, student_number)` first when `parsedStudentNumber` is non-null,
 * followed by paginated partial name matches (`ILIKE`).
 */
export async function searchStudentsInCafeteria(
  client: PrismaClient,
  ctx: AuthContext,
  options: {
    query: string;
    parsedStudentNumber: bigint | null;
    status?: StudentStatus;
    limit: number;
    offset: number;
  },
) {
  const statusFilter = options.status ? { status: options.status } : {};

  const exactMatch =
    options.parsedStudentNumber !== null
      ? await client.student.findFirst({
          where: scopeWhereByCafeteria(ctx, {
            studentNumber: options.parsedStudentNumber,
            ...statusFilter,
          }),
          select: STUDENT_LIST_SELECT,
        })
      : null;

  const nameWhere: Prisma.StudentWhereInput = scopeWhereByCafeteria(ctx, {
    ...statusFilter,
    fullName: {
      contains: options.query,
      mode: "insensitive" as const,
    },
    ...(exactMatch ? { id: { not: exactMatch.id } } : {}),
  });

  const nameTotal = await client.student.count({ where: nameWhere });
  const total = nameTotal + (exactMatch ? 1 : 0);

  if (exactMatch && options.offset === 0) {
    const remainingSlots = Math.max(0, options.limit - 1);
    const nameMatches =
      remainingSlots > 0
        ? await client.student.findMany({
            where: nameWhere,
            select: STUDENT_LIST_SELECT,
            orderBy: [{ fullName: "asc" }, { studentNumber: "asc" }],
            take: remainingSlots,
            skip: 0,
          })
        : [];

    return {
      items: [exactMatch, ...nameMatches],
      total,
    };
  }

  const adjustedOffset = exactMatch ? Math.max(0, options.offset - 1) : options.offset;
  const nameMatches = await client.student.findMany({
    where: nameWhere,
    select: STUDENT_LIST_SELECT,
    orderBy: [{ fullName: "asc" }, { studentNumber: "asc" }],
    take: options.limit,
    skip: adjustedOffset,
  });

  return {
    items: nameMatches,
    total,
  };
}
