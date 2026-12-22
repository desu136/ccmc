import Link from "next/link";
import {
  ArrowDownLeftIcon,
  ArrowUpRightIcon,
  ChevronRightIcon,
  StudentsIcon,
  WalletIcon,
} from "@/components/ui/icons";
import { TransactionList } from "@/features/balance/components/transaction-list";
import { DashboardQuickActions } from "@/features/dashboard/components/dashboard-quick-actions";
import { getDashboardSummary } from "@/features/dashboard/service";
import { requirePageSession } from "@/lib/auth-guard";
import { getDb } from "@/lib/db";
import { formatMoney } from "@/lib/money";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const ctx = await requirePageSession("dashboard:read");
  const summary = await getDashboardSummary(getDb(), ctx);

  return (
    <section className="space-y-5">
      <DashboardQuickActions />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-emerald-900/15 bg-emerald-900 p-4 text-white shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-emerald-100">
            <span>Total student balances</span>
            <WalletIcon className="h-4 w-4 text-amber-200" />
          </div>
          <p className="mt-2 text-2xl font-bold tracking-tight tabular-nums">
            {formatMoney(summary.totalOutstandingBalance, summary.currencyCode)}
          </p>
          <p className="mt-1 text-xs text-emerald-200">Combined active &amp; inactive balances</p>
        </div>

        <div className="rounded-2xl border border-stone-200/90 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-stone-500">
            <span>Total credits</span>
            <ArrowDownLeftIcon className="h-4 w-4 text-emerald-700" />
          </div>
          <p className="mt-2 text-2xl font-bold tracking-tight text-emerald-900 tabular-nums">
            {formatMoney(summary.totalCredits, summary.currencyCode)}
          </p>
          <p className="mt-1 text-xs text-stone-500">Total deposits recorded</p>
        </div>

        <div className="rounded-2xl border border-stone-200/90 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-stone-500">
            <span>Total deductions</span>
            <ArrowUpRightIcon className="h-4 w-4 text-rose-700" />
          </div>
          <p className="mt-2 text-2xl font-bold tracking-tight text-rose-800 tabular-nums">
            {formatMoney(summary.totalDebits, summary.currencyCode)}
          </p>
          <p className="mt-1 text-xs text-stone-500">Total spending deducted</p>
        </div>

        <div className="rounded-2xl border border-stone-200/90 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-stone-500">
            <span>Students</span>
            <StudentsIcon className="h-4 w-4 text-stone-400" />
          </div>
          <p className="mt-2 text-2xl font-bold tracking-tight text-stone-900 tabular-nums">
            {summary.totalStudents}
          </p>
          <p className="mt-1 text-xs font-medium text-stone-600 tabular-nums">
            <span className="text-emerald-800">{summary.activeStudents} active</span> &middot;{" "}
            <span>{summary.inactiveStudents} inactive</span>
          </p>
        </div>
      </div>

      <div className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-bold tracking-tight text-stone-900">Recent transactions</h2>
          <Link
            href="/transactions"
            className="inline-flex min-h-10 items-center gap-1 rounded-xl px-2.5 py-1.5 text-sm font-semibold text-emerald-900 hover:bg-emerald-50"
          >
            <span>View all</span>
            <ChevronRightIcon className="h-4 w-4" />
          </Link>
        </div>

        <TransactionList
          items={summary.recentTransactions}
          cafeteriaTimezone={summary.timezone}
          showStudent
          emptyTitle="No transactions recorded yet"
          emptyDescription="Register a student and add balance to start recording activity."
        />
      </div>
    </section>
  );
}
