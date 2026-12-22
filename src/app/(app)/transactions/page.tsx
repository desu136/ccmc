import Link from "next/link";
import { StatusBanner } from "@/components/ui/feedback-states";
import { SearchIcon } from "@/components/ui/icons";
import { TransactionList } from "@/features/balance/components/transaction-list";
import { listBalanceTransactions } from "@/features/balance/service";
import { listStudents } from "@/features/students/service";
import { requirePageSession } from "@/lib/auth-guard";
import { getDb } from "@/lib/db";
import { ValidationError } from "@/lib/errors";

export const dynamic = "force-dynamic";

function buildTransactionsHref(params: {
  q?: string;
  type?: string;
  studentId?: string;
  fromDate?: string;
  toDate?: string;
  page?: number;
}): string {
  const sp = new URLSearchParams();
  if (params.q) sp.set("q", params.q);
  if (params.type && params.type !== "ALL") sp.set("type", params.type);
  if (params.studentId) sp.set("studentId", params.studentId);
  if (params.fromDate) sp.set("fromDate", params.fromDate);
  if (params.toDate) sp.set("toDate", params.toDate);
  if (params.page && params.page > 1) sp.set("page", String(params.page));
  const qs = sp.toString();
  return qs ? `/transactions?${qs}` : "/transactions";
}

export default async function TransactionsPage({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    type?: string;
    studentId?: string;
    fromDate?: string;
    toDate?: string;
    page?: string;
  }>;
}) {
  const ctx = await requirePageSession("transactions:read");
  const resolved = await searchParams;
  const q = resolved.q?.trim() ?? "";
  const type =
    resolved.type === "CREDIT" || resolved.type === "DEBIT" ? resolved.type : "ALL";
  const studentId = resolved.studentId?.trim() ?? "";
  const fromDate = resolved.fromDate?.trim() ?? "";
  const toDate = resolved.toDate?.trim() ?? "";
  const page = resolved.page?.trim() || "1";

  const db = getDb();
  const [studentsForFilter, ledgerResult] = await Promise.all([
    listStudents(db, ctx, { page: 1, pageSize: 100 }),
    (async () => {
      try {
        return {
          data: await listBalanceTransactions(db, ctx, {
            q,
            type,
            studentId,
            fromDate,
            toDate,
            page,
            pageSize: 25,
          }),
          error: null as string | null,
        };
      } catch (error) {
        if (error instanceof ValidationError) {
          return {
            data: await listBalanceTransactions(db, ctx, { page: 1, pageSize: 25 }),
            error: error.message,
          };
        }
        throw error;
      }
    })(),
  ]);

  const result = ledgerResult.data;
  const totalPages = Math.max(1, Math.ceil(result.total / result.pageSize));
  const hasActiveFilters = Boolean(q || type !== "ALL" || studentId || fromDate || toDate);

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-stone-900">Transactions</h1>
          <p className="mt-0.5 text-sm text-stone-600 tabular-nums">
            {result.total} {result.total === 1 ? "entry" : "entries"} ({ctx.cafeteria.timezone})
          </p>
        </div>
        <Link
          href="/dashboard"
          className="inline-flex min-h-9 items-center justify-center rounded-xl border border-stone-300 bg-white px-3 py-1.5 text-xs font-semibold text-stone-900 shadow-2xs hover:bg-stone-50 sm:min-h-10 sm:px-3.5 sm:text-sm"
        >
          Back to Dashboard
        </Link>
      </div>

      <form
        method="GET"
        action="/transactions"
        className="space-y-3 rounded-2xl border border-stone-200/90 bg-white p-4 shadow-xs"
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-1.5 sm:col-span-2">
            <label htmlFor="tx-q" className="block text-xs font-semibold uppercase tracking-wide text-stone-600">
              Search student or description
            </label>
            <div className="relative">
              <SearchIcon className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-stone-400" />
              <input
                id="tx-q"
                name="q"
                type="search"
                defaultValue={q}
                placeholder="Name, CAF ID, or note..."
                className="min-h-12 w-full rounded-xl border border-stone-300 bg-white pr-3.5 pl-10 text-base text-stone-900 placeholder:text-stone-400 focus-visible:outline-2 focus-visible:outline-emerald-800"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="tx-type" className="block text-xs font-semibold uppercase tracking-wide text-stone-600">
              Type
            </label>
            <select
              id="tx-type"
              name="type"
              defaultValue={type}
              className="min-h-12 w-full rounded-xl border border-stone-300 bg-white px-3 py-2.5 text-base text-stone-900 focus-visible:outline-2 focus-visible:outline-emerald-800"
            >
              <option value="ALL">All types</option>
              <option value="CREDIT">Credits only</option>
              <option value="DEBIT">Deductions only</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="tx-student" className="block text-xs font-semibold uppercase tracking-wide text-stone-600">
              Student
            </label>
            <select
              id="tx-student"
              name="studentId"
              defaultValue={studentId}
              className="min-h-12 w-full rounded-xl border border-stone-300 bg-white px-3 py-2.5 text-base text-stone-900 focus-visible:outline-2 focus-visible:outline-emerald-800"
            >
              <option value="">All students</option>
              {studentsForFilter.items.map((student) => (
                <option key={student.id} value={student.id}>
                  {student.studentNumber} — {student.fullName}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:items-end">
          <div className="space-y-1.5">
            <label htmlFor="tx-from" className="block text-xs font-semibold uppercase tracking-wide text-stone-600">
              From date
            </label>
            <input
              id="tx-from"
              name="fromDate"
              type="date"
              defaultValue={fromDate}
              className="min-h-12 w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-base text-stone-900 focus-visible:outline-2 focus-visible:outline-emerald-800"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="tx-to" className="block text-xs font-semibold uppercase tracking-wide text-stone-600">
              To date
            </label>
            <input
              id="tx-to"
              name="toDate"
              type="date"
              defaultValue={toDate}
              className="min-h-12 w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-base text-stone-900 focus-visible:outline-2 focus-visible:outline-emerald-800"
            />
          </div>

          <div className="flex gap-2">
            <button
              type="submit"
              className="inline-flex min-h-10 flex-1 cursor-pointer items-center justify-center rounded-xl bg-emerald-900 px-4 py-2 text-sm font-semibold text-white shadow-2xs transition hover:bg-emerald-800 sm:min-h-11 sm:px-5 sm:text-base"
            >
              Apply filters
            </button>
            {hasActiveFilters ? (
              <Link
                href="/transactions"
                className="inline-flex min-h-10 items-center justify-center rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-sm font-semibold text-stone-700 hover:bg-stone-50 sm:min-h-11"
              >
                Reset
              </Link>
            ) : null}
          </div>
        </div>
      </form>

      {ledgerResult.error ? (
        <StatusBanner
          tone="validation-error"
          message={`${ledgerResult.error} Showing unfiltered transactions instead.`}
        />
      ) : null}

      <TransactionList
        items={result.items}
        cafeteriaTimezone={ctx.cafeteria.timezone}
        showStudent
        allowAdjustment
        emptyTitle={hasActiveFilters ? "No matching transactions" : "No transactions yet"}
        emptyDescription={
          hasActiveFilters
            ? "Try adjusting your type, student, or date range filters."
            : "Credits and deductions will appear here as they are recorded."
        }
      />

      {totalPages > 1 ? (
        <div className="flex items-center justify-between gap-3 pt-1">
          {result.page > 1 ? (
            <Link
              href={buildTransactionsHref({
                q,
                type,
                studentId,
                fromDate,
                toDate,
                page: result.page - 1,
              })}
              className="inline-flex min-h-11 items-center justify-center rounded-xl border border-stone-300 bg-white px-4 py-2 text-sm font-semibold text-stone-900 hover:bg-stone-50"
            >
              Previous
            </Link>
          ) : (
            <span />
          )}
          <span className="text-sm font-medium text-stone-600 tabular-nums">
            Page {result.page} of {totalPages}
          </span>
          {result.page < totalPages ? (
            <Link
              href={buildTransactionsHref({
                q,
                type,
                studentId,
                fromDate,
                toDate,
                page: result.page + 1,
              })}
              className="inline-flex min-h-11 items-center justify-center rounded-xl border border-stone-300 bg-white px-4 py-2 text-sm font-semibold text-stone-900 hover:bg-stone-50"
            >
              Next
            </Link>
          ) : (
            <span />
          )}
        </div>
      ) : null}
    </section>
  );
}
