import Link from "next/link";
import { EmptyState } from "@/components/ui/feedback-states";
import { requirePageSession } from "@/lib/auth-guard";

export const dynamic = "force-dynamic";

export default async function DailyReportsPage() {
  await requirePageSession("reports:daily");

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-semibold text-slate-900">Daily Reports</h1>
        <Link
          href="/meals/history"
          className="inline-flex min-h-11 items-center justify-center rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-900 hover:bg-slate-100"
        >
          Meal History by Date
        </Link>
      </div>
      <EmptyState
        title="Daily meal reports coming in Task 15"
        description="Daily breakfast, lunch, and dinner counts and served-student lists will appear here."
      />
    </section>
  );
}
