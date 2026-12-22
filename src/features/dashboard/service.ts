import type { PrismaClient } from "@/generated/prisma/client";
import type { AuthContext } from "@/lib/auth-guard";
import { ForbiddenError } from "@/lib/errors";
import { toMoneyString } from "@/lib/money";
import { hasPermission } from "@/lib/permissions";
import { listTransactionsInCafeteria } from "@/features/balance/repository";
import type { BalanceTransactionDto } from "@/features/balance/service";
import { formatStudentNumber } from "@/features/students/format";

export interface DashboardSummaryDto {
  totalStudents: number;
  activeStudents: number;
  inactiveStudents: number;
  totalOutstandingBalance: string;
  totalCredits: string;
  totalDebits: string;
  currencyCode: string;
  timezone: string;
  recentTransactions: BalanceTransactionDto[];
}

/**
 * Returns cafeteria-scoped dashboard KPIs and recent balance transactions
 * using exact Decimal sums from PostgreSQL.
 */
export async function getDashboardSummary(
  client: PrismaClient,
  ctx: AuthContext,
): Promise<DashboardSummaryDto> {
  if (!hasPermission(ctx.role, "dashboard:read")) {
    throw new ForbiddenError();
  }

  const [studentGroups, balanceAgg, txGroups, recentTxResult] = await Promise.all([
    client.student.groupBy({
      by: ["status"],
      where: { cafeteriaId: ctx.cafeteria.id },
      _count: { _all: true },
    }),
    client.student.aggregate({
      where: { cafeteriaId: ctx.cafeteria.id },
      _sum: { balance: true },
    }),
    client.balanceTransaction.groupBy({
      by: ["type"],
      where: { cafeteriaId: ctx.cafeteria.id },
      _sum: { amount: true },
    }),
    listTransactionsInCafeteria(client, ctx, { limit: 8, offset: 0 }),
  ]);

  let activeStudents = 0;
  let inactiveStudents = 0;
  for (const group of studentGroups) {
    if (group.status === "ACTIVE") activeStudents = group._count._all;
    if (group.status === "INACTIVE") inactiveStudents = group._count._all;
  }

  let totalCredits = "0.00";
  let totalDebits = "0.00";
  for (const group of txGroups) {
    if (group.type === "CREDIT") {
      totalCredits = toMoneyString(group._sum.amount ?? "0");
    }
    if (group.type === "DEBIT") {
      totalDebits = toMoneyString(group._sum.amount ?? "0");
    }
  }

  return {
    totalStudents: activeStudents + inactiveStudents,
    activeStudents,
    inactiveStudents,
    totalOutstandingBalance: toMoneyString(balanceAgg._sum.balance ?? "0"),
    totalCredits,
    totalDebits,
    currencyCode: ctx.cafeteria.currencyCode,
    timezone: ctx.cafeteria.timezone,
    recentTransactions: recentTxResult.items.map((row) => ({
      id: row.id,
      studentId: row.student.id,
      studentNumber: formatStudentNumber(row.student.studentNumber),
      studentName: row.student.fullName,
      studentStatus: row.student.status,
      type: row.type,
      amount: toMoneyString(row.amount),
      currencyCode: ctx.cafeteria.currencyCode,
      description: row.description,
      createdById: row.createdBy.id,
      createdByName: row.createdBy.fullName,
      createdAt: row.createdAt,
    })),
  };
}
