import { EmptyState } from "@/components/ui/feedback-states";
import { requirePageSession } from "@/lib/auth-guard";

export const dynamic = "force-dynamic";

export default async function MealCheckPage() {
  await requirePageSession("meals:record");

  return (
    <section className="space-y-4">
      <h1 className="text-xl font-semibold text-slate-900">Meal Check</h1>
      <EmptyState
        title="Meal check screen ready"
        description="Student search, eligibility display, and meal recording will be connected in Tasks 8–13."
      />
    </section>
  );
}
