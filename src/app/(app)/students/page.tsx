import Link from "next/link";
import { EmptyState } from "@/components/ui/feedback-states";
import { ChevronRightIcon, PlusIcon, SearchIcon } from "@/components/ui/icons";
import { StatusBadge } from "@/components/ui/status-badge";
import { listStudents } from "@/features/students/service";
import { requirePageSession } from "@/lib/auth-guard";
import { getDb } from "@/lib/db";
import { ValidationError } from "@/lib/errors";
import { formatMoney } from "@/lib/money";

export const dynamic = "force-dynamic";

function getInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return (parts[0]?.slice(0, 2) ?? "?").toUpperCase();
  return `${parts[0]?.[0] ?? ""}${parts[parts.length - 1]?.[0] ?? ""}`.toUpperCase();
}

function buildStudentsHref(params: { q?: string; status?: string; page?: number }): string {
  const sp = new URLSearchParams();
  if (params.q) sp.set("q", params.q);
  if (params.status && params.status !== "ALL") sp.set("status", params.status);
  if (params.page && params.page > 1) sp.set("page", String(params.page));
  const qs = sp.toString();
  return qs ? `/students?${qs}` : "/students";
}

export default async function StudentsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string; page?: string }>;
}) {
  const ctx = await requirePageSession("students:read");
  const resolved = await searchParams;
  const q = resolved.q?.trim() ?? "";
  const status =
    resolved.status === "ACTIVE" || resolved.status === "INACTIVE" ? resolved.status : "ALL";
  const parsedPage = Number.parseInt(resolved.page ?? "1", 10);
  const page = Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1;

  const db = getDb();
  let result;
  try {
    result = await listStudents(db, ctx, { q, status, page, pageSize: 20 });
  } catch (error) {
    if (error instanceof ValidationError) {
      result = await listStudents(db, ctx, { q: "", status: "ALL", page: 1, pageSize: 20 });
    } else {
      throw error;
    }
  }

  const totalPages = Math.max(1, Math.ceil(result.total / result.pageSize));
  const statusTabs: Array<{ value: "ALL" | "ACTIVE" | "INACTIVE"; label: string }> = [
    { value: "ALL", label: "All" },
    { value: "ACTIVE", label: "Active" },
    { value: "INACTIVE", label: "Inactive" },
  ];

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-stone-900">Students</h1>
          <p className="mt-0.5 text-sm text-stone-600 tabular-nums">
            {result.total} {result.total === 1 ? "student" : "students"} matching
          </p>
        </div>
        <Link
          href="/students/new"
          className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl bg-emerald-900 px-3.5 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800 sm:px-4"
        >
          <PlusIcon className="h-4 w-4" />
          <span>Register student</span>
        </Link>
      </div>

      <div className="space-y-3 rounded-2xl border border-stone-200/90 bg-white p-4 shadow-xs">
        <form method="GET" action="/students" className="flex flex-col gap-2.5 sm:flex-row">
          <input type="hidden" name="status" value={status} />
          <div className="relative flex-1">
            <label htmlFor="students-filter-q" className="sr-only">
              Search students by ID or name
            </label>
            <SearchIcon className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-stone-400" />
            <input
              id="students-filter-q"
              name="q"
              type="search"
              defaultValue={q}
              placeholder="Search by CAF ID, number, or name..."
              className="min-h-10 w-full rounded-xl border border-stone-300 bg-white pr-3.5 pl-10 text-sm text-stone-900 placeholder:text-stone-400 focus-visible:outline-2 focus-visible:outline-emerald-800 sm:min-h-11 sm:text-base"
            />
          </div>
          <div className="flex gap-2">
            <button
              type="submit"
              className="inline-flex min-h-10 flex-1 cursor-pointer items-center justify-center rounded-xl bg-emerald-900 px-4 py-2 text-sm font-semibold text-white shadow-2xs transition hover:bg-emerald-800 sm:min-h-11 sm:flex-none sm:px-5"
            >
              Search
            </button>
            {q || status !== "ALL" ? (
              <Link
                href="/students"
                className="inline-flex min-h-10 items-center justify-center rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-sm font-semibold text-stone-700 hover:bg-stone-50 sm:min-h-11"
              >
                Reset
              </Link>
            ) : null}
          </div>
        </form>

        <div className="flex flex-wrap items-center gap-2" role="navigation" aria-label="Status filter">
          {statusTabs.map((tab) => {
            const isSelected = status === tab.value;
            return (
              <Link
                key={tab.value}
                href={buildStudentsHref({ q, status: tab.value, page: 1 })}
                aria-current={isSelected ? "page" : undefined}
                className={[
                  "inline-flex min-h-10 items-center justify-center rounded-full border px-3.5 py-1.5 text-xs font-semibold transition sm:text-sm",
                  isSelected
                    ? "border-emerald-900 bg-emerald-900 text-white"
                    : "border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100",
                ].join(" ")}
              >
                {tab.label}
              </Link>
            );
          })}
        </div>
      </div>

      {result.items.length === 0 ? (
        <EmptyState
          title={q || status !== "ALL" ? "No matching students" : "No students registered yet"}
          description={
            q || status !== "ALL"
              ? "Try a different search term or reset your status filter."
              : "Register your first student to assign a unique student number."
          }
        />
      ) : (
        <>
          {/* Mobile compact cards (< md) */}
          <ul className="space-y-2.5 md:hidden">
            {result.items.map((student) => (
              <li key={student.id}>
                <Link
                  href={`/students/${student.id}`}
                  className="flex min-h-16 items-center justify-between gap-3 rounded-2xl border border-stone-200/90 bg-white p-3.5 shadow-2xs transition hover:border-emerald-700/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      aria-hidden="true"
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-xs font-bold text-emerald-900"
                    >
                      {getInitials(student.fullName)}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-stone-900">
                        {student.fullName}
                      </p>
                      <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-stone-600">
                        <span className="font-mono font-semibold text-stone-700 tabular-nums">
                          {student.studentNumber}
                        </span>
                        {student.phone ? <span>&middot; {student.phone}</span> : null}
                      </p>
                      <p className="mt-1 text-sm font-bold text-emerald-900 tabular-nums">
                        {formatMoney(student.balance, student.currencyCode)}
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1.5">
                    <StatusBadge status={student.status} />
                    <ChevronRightIcon className="h-4 w-4 text-stone-400" />
                  </div>
                </Link>
              </li>
            ))}
          </ul>

          {/* Desktop table (md+) */}
          <div className="hidden overflow-hidden rounded-2xl border border-stone-200/90 bg-white shadow-2xs md:block">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-stone-200 bg-stone-50/90 text-xs font-semibold uppercase tracking-wide text-stone-600">
                    <th className="px-4 py-3">Student #</th>
                    <th className="px-4 py-3">Full name</th>
                    <th className="px-4 py-3">Phone</th>
                    <th className="px-4 py-3 text-right">Current balance</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Profile</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {result.items.map((student) => (
                    <tr key={student.id} className="transition hover:bg-stone-50/70">
                      <td className="px-4 py-3 font-mono text-xs font-semibold text-stone-700 tabular-nums">
                        {student.studentNumber}
                      </td>
                      <td className="px-4 py-3 font-semibold text-stone-900">
                        <Link
                          href={`/students/${student.id}`}
                          className="hover:text-emerald-900 hover:underline"
                        >
                          {student.fullName}
                        </Link>
                      </td>
                      <td className="px-4 py-3 text-stone-600">
                        {student.phone ?? <span className="text-stone-400">—</span>}
                      </td>
                      <td className="px-4 py-3 text-right font-bold text-emerald-900 tabular-nums">
                        {formatMoney(student.balance, student.currencyCode)}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={student.status} />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Link
                          href={`/students/${student.id}`}
                          className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-stone-200 bg-white px-3 py-1 text-xs font-semibold text-stone-800 hover:bg-stone-50"
                        >
                          <span>Open</span>
                          <ChevronRightIcon className="h-3.5 w-3.5" />
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {totalPages > 1 ? (
        <div className="flex items-center justify-between gap-3 pt-1">
          {page > 1 ? (
            <Link
              href={buildStudentsHref({ q, status, page: page - 1 })}
              className="inline-flex min-h-11 items-center justify-center rounded-xl border border-stone-300 bg-white px-4 py-2 text-sm font-semibold text-stone-900 hover:bg-stone-50"
            >
              Previous
            </Link>
          ) : (
            <span />
          )}
          <span className="text-sm font-medium text-stone-600 tabular-nums">
            Page {page} of {totalPages}
          </span>
          {page < totalPages ? (
            <Link
              href={buildStudentsHref({ q, status, page: page + 1 })}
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
