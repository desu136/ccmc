import Link from "next/link";
import { ArrowLeftIcon } from "@/components/ui/icons";
import { StudentForm } from "@/features/students/components/student-form";
import { requirePageSession } from "@/lib/auth-guard";

export const dynamic = "force-dynamic";

export default async function NewStudentPage() {
  await requirePageSession("students:write");

  return (
    <section className="mx-auto max-w-xl space-y-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-stone-900">Register student</h1>
          <p className="mt-0.5 text-sm text-stone-600">
            Assigns a unique CAF student number automatically.
          </p>
        </div>
        <Link
          href="/students"
          className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-sm font-semibold text-stone-900 shadow-2xs hover:bg-stone-50"
        >
          <ArrowLeftIcon className="h-4 w-4" />
          <span>Back</span>
        </Link>
      </div>

      <div className="rounded-2xl border border-stone-200/90 bg-white p-5 shadow-xs sm:p-6">
        <StudentForm mode="create" />
      </div>
    </section>
  );
}
