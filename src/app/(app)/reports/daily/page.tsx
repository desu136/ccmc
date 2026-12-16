import { EmptyState } from "@/components/ui/feedback-states";
import { requirePageSession } from "@/lib/auth-guard";

export const dynamic = "force-dynamic";

export default async function DailyReportsPage() {
  await requirePageSession("reports:daily");

  return (
    <section className="space-y-4">
      <h1 className="text-xl font-semibold text-slate-900">Daily Reports</h1>
      <EmptyState
        title="Daily meal reports coming in Task 15"
        description="Daily breakfast, lunch, and dinner counts and served-student lists will appear here."
      />
    </section>
  );
}
