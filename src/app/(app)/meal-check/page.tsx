import { MealCheckWorkspace } from "@/features/meals/components/meal-check-workspace";
import { requirePageSession } from "@/lib/auth-guard";

export const dynamic = "force-dynamic";

export default async function MealCheckPage() {
  await requirePageSession("meals:record");

  return (
    <section className="space-y-4">
      <h1 className="text-xl font-semibold text-slate-900">Meal Check</h1>
      <MealCheckWorkspace />
    </section>
  );
}
