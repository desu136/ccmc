import type { DashboardSummaryDto } from "@cafeteria/contracts";
import type { PrismaClient } from "../../generated/prisma/client.js";
import type { AuthContext } from "../../middleware/auth.js";
import { ForbiddenError } from "../../lib/errors.js";
import { toMoneyString } from "../../lib/money.js";
import { hasPermission } from "../../lib/permissions.js";
import { toTransactionDto } from "../balance/mapper.js";
import { fetchDashboardAggregates } from "./repository.js";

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

  const { studentGroups, balanceAgg, txGroups, recentTxResult } = await fetchDashboardAggregates(
    client,
    ctx,
  );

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
    recentTransactions: recentTxResult.items.map((row) =>
      toTransactionDto(row, ctx.cafeteria.currencyCode),
    ),
  };
}
