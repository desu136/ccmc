import type { ContractStatus, PrismaClient } from "@/generated/prisma/client";
import type { AuthContext } from "@/lib/auth-guard";
import { assertTenantRecord, scopeWhereByCafeteria } from "@/lib/tenant";

const CONTRACT_DETAIL_SELECT = {
  id: true,
  cafeteriaId: true,
  studentId: true,
  startDate: true,
  endDate: true,
  totalAmount: true,
  status: true,
  createdAt: true,
  updatedAt: true,
  student: {
    select: {
      id: true,
      studentNumber: true,
      fullName: true,
      status: true,
    },
  },
  meals: {
    select: {
      mealType: {
        select: {
          id: true,
          code: true,
          name: true,
          sortOrder: true,
        },
      },
    },
    orderBy: {
      mealType: {
        sortOrder: "asc" as const,
      },
    },
  },
  payments: {
    select: {
      id: true,
      amount: true,
      status: true,
      method: true,
      reference: true,
      paidAt: true,
      createdAt: true,
      refundReason: true,
    },
    orderBy: {
      createdAt: "desc" as const,
    },
  },
} as const;

export async function listActiveMealTypes(client: PrismaClient) {
  return client.mealType.findMany({
    where: { isActive: true },
    orderBy: { sortOrder: "asc" },
    select: {
      id: true,
      code: true,
      name: true,
      sortOrder: true,
    },
  });
}

export async function listContractsInCafeteria(
  client: PrismaClient,
  ctx: AuthContext,
  options: { studentId?: string; limit: number; offset: number },
) {
  const where = scopeWhereByCafeteria(ctx, {
    ...(options.studentId ? { studentId: options.studentId } : {}),
  });

  const [items, total] = await Promise.all([
    client.contract.findMany({
      where,
      select: CONTRACT_DETAIL_SELECT,
      orderBy: [{ createdAt: "desc" }, { startDate: "desc" }],
      take: options.limit,
      skip: options.offset,
    }),
    client.contract.count({ where }),
  ]);

  return { items, total };
}

export async function findContractDetailInCafeteria(
  client: PrismaClient,
  ctx: AuthContext,
  contractId: string,
) {
  const record = await client.contract.findFirst({
    where: scopeWhereByCafeteria(ctx, { id: contractId }),
    select: CONTRACT_DETAIL_SELECT,
  });

  return assertTenantRecord(record);
}

export async function verifyStudentBelongsToCafeteria(
  client: PrismaClient,
  ctx: AuthContext,
  studentId: string,
) {
  const student = await client.student.findFirst({
    where: scopeWhereByCafeteria(ctx, { id: studentId }),
    select: { id: true },
  });
  return assertTenantRecord(student);
}

export async function createDraftContractInCafeteria(
  client: PrismaClient,
  ctx: AuthContext,
  data: {
    studentId: string;
    startDate: Date;
    endDate: Date;
    totalAmount: string;
    mealTypeIds: number[];
  },
) {
  await verifyStudentBelongsToCafeteria(client, ctx, data.studentId);

  return client.contract.create({
    data: {
      cafeteriaId: ctx.cafeteria.id,
      studentId: data.studentId,
      startDate: data.startDate,
      endDate: data.endDate,
      totalAmount: data.totalAmount,
      status: "DRAFT",
      createdById: ctx.user.id,
      ...(data.mealTypeIds.length > 0
        ? {
            meals: {
              create: data.mealTypeIds.map((mealTypeId) => ({ mealTypeId })),
            },
          }
        : {}),
    },
    select: CONTRACT_DETAIL_SELECT,
  });
}

export async function updateContractStatusInCafeteria(
  client: PrismaClient,
  ctx: AuthContext,
  contractId: string,
  fromStatus: ContractStatus,
  toStatus: ContractStatus,
) {
  const updated = await client.contract.updateMany({
    where: scopeWhereByCafeteria(ctx, { id: contractId, status: fromStatus }),
    data: { status: toStatus },
  });

  if (updated.count === 0) {
    return null;
  }

  return findContractDetailInCafeteria(client, ctx, contractId);
}
