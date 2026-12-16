import Link from "next/link";
import { EmptyState } from "@/components/ui/feedback-states";
import { StatusBadge } from "@/components/ui/status-badge";
import { StudentSearch } from "@/features/students/components/student-search";
import { listStudents } from "@/features/students/service";
import { requirePageSession } from "@/lib/auth-guard";
import { getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function StudentsPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const ctx = await requirePageSession("students:read");
  const params = await searchParams;
  const parsedPage = Number.parseInt(params.page ?? "1", 10);
  const page = Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1;

  const result = await listStudents(getDb(), ctx, { page, pageSize: 25 });
  const totalPages = Math.max(1, Math.ceil(result.total / result.pageSize));

  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Students</h1>
          <p className="text-sm text-slate-600">{result.total} registered</p>
        </div>
        <Link
          href="/students/new"
          className="inline-flex min-h-12 items-center justify-center rounded-lg bg-slate-900 px-4 py-2.5 text-base font-semibold text-white transition hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
        >
          Register student
        </Link>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <StudentSearch mode="navigate" />
      </div>

      {result.items.length === 0 ? (
        <EmptyState
          title="No students registered yet"
          description="Register your first student to assign a unique student number."
        />
      ) : (
        <ul className="space-y-3">
          {result.items.map((student) => (
            <li key={student.id}>
              <Link
                href={`/students/${student.id}`}
                className="flex min-h-16 items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-slate-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
              >
                <div className="min-w-0">
                  <p className="truncate text-base font-semibold text-slate-900">
                    {student.fullName}
                  </p>
                  <p className="text-sm font-medium text-slate-600">
                    {student.studentNumber}
                    {student.phone ? ` · ${student.phone}` : ""}
                  </p>
                </div>
                <StatusBadge status={student.status} />
              </Link>
            </li>
          ))}
        </ul>
      )}

      {totalPages > 1 ? (
        <div className="flex items-center justify-between gap-3 pt-2">
          {page > 1 ? (
            <Link
              href={`/students?page=${page - 1}`}
              className="inline-flex min-h-11 items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-900 hover:bg-slate-100"
            >
              Previous
            </Link>
          ) : (
            <span />
          )}
          <span className="text-sm text-slate-600">
            Page {page} of {totalPages}
          </span>
          {page < totalPages ? (
            <Link
              href={`/students?page=${page + 1}`}
              className="inline-flex min-h-11 items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-900 hover:bg-slate-100"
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
