import Link from "next/link";
import { EmptyState } from "@/components/ui/feedback-states";
import { StatusBadge } from "@/components/ui/status-badge";
import { getDailyMealReport } from "@/features/reports/service";
import { requirePageSession } from "@/lib/auth-guard";
import { getDb } from "@/lib/db";
import { ValidationError } from "@/lib/errors";
import { formatTimestampInTimeZone, getServiceDateString } from "@/lib/time";

export const dynamic = "force-dynamic";

export default async function DailyReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ serviceDate?: string; meal?: string; page?: string }>;
}) {
  const ctx = await requirePageSession("reports:daily");
  const resolved = await searchParams;
  const defaultDate = getServiceDateString(ctx.cafeteria.timezone);
  const selectedDate = resolved.serviceDate?.trim() || defaultDate;
  const selectedMeal = resolved.meal?.trim() || "BREAKFAST";
  const page = resolved.page?.trim() || "1";

  const db = getDb();
  let report;
  let queryError: string | null = null;

  try {
    report = await getDailyMealReport(db, ctx, {
      serviceDate: selectedDate,
      meal: selectedMeal,
      page,
      pageSize: 25,
    });
  } catch (error) {
    if (error instanceof ValidationError) {
      queryError = error.message;
      report = await getDailyMealReport(db, ctx, {
        serviceDate: defaultDate,
        meal: "BREAKFAST",
        page: 1,
        pageSize: 25,
      });
    } else {
      throw error;
    }
  }

  const totalPages = Math.max(
    1,
    Math.ceil(report.servedStudents.total / report.servedStudents.pageSize),
  );

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Daily Reports</h1>
          <p className="text-sm text-slate-600">
            {report.serviceDate} ({report.timezone}) &middot; {report.totalServed} total served
            (voided excluded)
          </p>
        </div>
        <Link
          href={`/meals/history?serviceDate=${encodeURIComponent(report.serviceDate)}`}
          className="inline-flex min-h-11 items-center justify-center rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-900 hover:bg-slate-100"
        >
          Meal History by Date
        </Link>
      </div>

      <form
        method="GET"
        action="/reports/daily"
        className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-end"
      >
        <input type="hidden" name="meal" value={report.selectedMeal.code} />
        <div className="flex-1 space-y-1.5">
          <label htmlFor="report-service-date" className="block text-sm font-medium text-slate-800">
            Service date
          </label>
          <input
            id="report-service-date"
            name="serviceDate"
            type="date"
            defaultValue={report.serviceDate}
            className="min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base text-slate-900 focus:border-slate-900 focus:outline-none"
          />
        </div>
        <button
          type="submit"
          className="inline-flex min-h-12 items-center justify-center rounded-xl bg-slate-900 px-5 py-3 text-base font-semibold text-white hover:bg-slate-800"
        >
          Show report
        </button>
      </form>

      {queryError ? (
        <div
          role="alert"
          className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-950"
        >
          {queryError} Showing today ({defaultDate}) instead.
        </div>
      ) : null}

      <div className="grid grid-cols-3 gap-2 sm:gap-3" role="tablist" aria-label="Meal types">
        {report.counts.map((item) => {
          const isSelected = item.code === report.selectedMeal.code;
          return (
            <Link
              key={item.mealTypeId}
              href={`/reports/daily?serviceDate=${encodeURIComponent(report.serviceDate)}&meal=${item.code}`}
              role="tab"
              aria-selected={isSelected}
              className={[
                "flex min-h-20 flex-col justify-between rounded-xl border p-3 transition",
                isSelected
                  ? "border-slate-900 bg-slate-900 text-white shadow-sm"
                  : "border-slate-200 bg-white text-slate-900 hover:border-slate-400",
              ].join(" ")}
            >
              <span
                className={[
                  "text-xs font-semibold uppercase tracking-wide",
                  isSelected ? "text-slate-200" : "text-slate-600",
                ].join(" ")}
              >
                {item.name}
              </span>
              <span className="mt-1 text-2xl font-bold tabular-nums">{item.count}</span>
            </Link>
          );
        })}
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold text-slate-900">
            {report.selectedMeal.name} &mdash; Served Students ({report.servedStudents.total})
          </h2>
        </div>

        {report.servedStudents.items.length === 0 ? (
          <EmptyState
            title={`No ${report.selectedMeal.name.toLowerCase()} meals served`}
            description={`Zero non-voided ${report.selectedMeal.name.toLowerCase()} records were found for ${report.serviceDate}.`}
          />
        ) : (
          <ul className="space-y-2.5">
            {report.servedStudents.items.map((row) => (
              <li
                key={row.mealRecordId}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 p-3"
              >
                <div className="min-w-0">
                  <Link
                    href={`/students/${row.studentId}`}
                    className="text-base font-semibold text-slate-900 underline decoration-slate-300 underline-offset-2 hover:text-slate-950"
                  >
                    {row.studentName}
                  </Link>
                  <p className="text-xs text-slate-600">
                    {row.studentNumber} &middot;{" "}
                    {formatTimestampInTimeZone(new Date(row.servedAt), report.timezone)} &middot; by{" "}
                    {row.servedByName}
                  </p>
                </div>
                <StatusBadge status={row.studentStatus} />
              </li>
            ))}
          </ul>
        )}

        {totalPages > 1 ? (
          <div className="mt-4 flex items-center justify-between border-t border-slate-200 pt-4">
            {report.servedStudents.page > 1 ? (
              <Link
                href={`/reports/daily?serviceDate=${encodeURIComponent(report.serviceDate)}&meal=${report.selectedMeal.code}&page=${report.servedStudents.page - 1}`}
                className="inline-flex min-h-11 items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-900 hover:bg-slate-100"
              >
                Previous
              </Link>
            ) : (
              <span className="text-sm text-slate-400">Previous</span>
            )}

            <span className="text-sm text-slate-700">
              Page {report.servedStudents.page} of {totalPages}
            </span>

            {report.servedStudents.page < totalPages ? (
              <Link
                href={`/reports/daily?serviceDate=${encodeURIComponent(report.serviceDate)}&meal=${report.selectedMeal.code}&page=${report.servedStudents.page + 1}`}
                className="inline-flex min-h-11 items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-900 hover:bg-slate-100"
              >
                Next
              </Link>
            ) : (
              <span className="text-sm text-slate-400">Next</span>
            )}
          </div>
        ) : null}
      </div>
    </section>
  );
}
