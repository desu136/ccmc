import type { BalanceTransactionDto } from "./balance.js";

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
