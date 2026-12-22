import type { PrismaClient } from "../../generated/prisma/client.js";
import type { AuthContext } from "../../middleware/auth.js";
import { listTransactionsInCafeteria } from "../balance/repository.js";

/** Fetches cafeteria-scoped KPI aggregates and recent ledger entries for the dashboard. */
export async function fetchDashboardAggregates(client: PrismaClient, ctx: AuthContext) {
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

  return { studentGroups, balanceAgg, txGroups, recentTxResult };
}
