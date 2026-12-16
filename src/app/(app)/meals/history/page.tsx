import Link from "next/link";
import { MealHistoryList } from "@/features/meals/components/meal-history-list";
import { listDateMealHistory } from "@/features/meals/service";
import { requirePageSession } from "@/lib/auth-guard";
import { getDb } from "@/lib/db";
import { ValidationError } from "@/lib/errors";
import { hasPermission } from "@/lib/permissions";
import { getServiceDateString } from "@/lib/time";

export const dynamic = "force-dynamic";

export default async function MealHistoryByDatePage({
  searchParams,
}: {
  searchParams: Promise<{ serviceDate?: string; page?: string }>;
}) {
  const ctx = await requirePageSession("meals:history");
  const resolved = await searchParams;
  const defaultDate = getServiceDateString(ctx.cafeteria.timezone);
  const selectedDate = resolved.serviceDate?.trim() || defaultDate;
  const page = resolved.page?.trim() || "1";

  const db = getDb();
  let history;
  let queryError: string | null = null;

  try {
    history = await listDateMealHistory(db, ctx, {
      serviceDate: selectedDate,
      page,
      pageSize: 25,
    });
  } catch (error) {
    if (error instanceof ValidationError) {
      queryError = error.message;
      history = await listDateMealHistory(db, ctx, {
        serviceDate: defaultDate,
        page: 1,
        pageSize: 25,
      });
    } else {
      throw error;
    }
  }

  const displayDate = history.serviceDate ?? defaultDate;
  const totalPages = Math.max(1, Math.ceil(history.total / history.pageSize));
  const canVoid = hasPermission(ctx.role, "meals:void");

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Meal History by Date</h1>
          <p className="text-sm text-slate-600">
            Showing {history.total} {history.total === 1 ? "record" : "records"} for {displayDate} (
            {ctx.cafeteria.timezone}).
          </p>
        </div>
        <Link
          href="/reports/daily"
          className="inline-flex min-h-11 items-center justify-center rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-900 hover:bg-slate-100"
        >
          Daily Reports
        </Link>
      </div>

      <form
        method="GET"
        action="/meals/history"
        className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-end"
      >
        <div className="flex-1 space-y-1.5">
          <label htmlFor="service-date-filter" className="block text-sm font-medium text-slate-800">
            Service date
          </label>
          <input
            id="service-date-filter"
            name="serviceDate"
            type="date"
            defaultValue={displayDate}
            className="min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base text-slate-900 focus:border-slate-900 focus:outline-none"
          />
        </div>
        <button
          type="submit"
          className="inline-flex min-h-12 items-center justify-center rounded-xl bg-slate-900 px-5 py-3 text-base font-semibold text-white hover:bg-slate-800"
        >
          Show records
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

      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <MealHistoryList
          items={history.items}
          cafeteriaTimezone={ctx.cafeteria.timezone}
          canVoid={canVoid}
          showStudent
          emptyMessage={`No meal records found for ${displayDate}.`}
        />

        {totalPages > 1 ? (
          <div className="mt-4 flex items-center justify-between border-t border-slate-200 pt-4">
            {history.page > 1 ? (
              <Link
                href={`/meals/history?serviceDate=${encodeURIComponent(displayDate)}&page=${history.page - 1}`}
                className="inline-flex min-h-11 items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-900 hover:bg-slate-100"
              >
                Previous
              </Link>
            ) : (
              <span className="text-sm text-slate-400">Previous</span>
            )}

            <span className="text-sm text-slate-700">
              Page {history.page} of {totalPages}
            </span>

            {history.page < totalPages ? (
              <Link
                href={`/meals/history?serviceDate=${encodeURIComponent(displayDate)}&page=${history.page + 1}`}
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
