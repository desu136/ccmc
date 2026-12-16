import { EmptyState } from "@/components/ui/feedback-states";
import { requirePageSession } from "@/lib/auth-guard";

export const dynamic = "force-dynamic";

export default async function ContractsPage() {
  await requirePageSession("contracts:read");

  return (
    <section className="space-y-4">
      <h1 className="text-xl font-semibold text-slate-900">Contracts</h1>
      <EmptyState
        title="Contract management coming in Task 9"
        description="Contract creation, activation, suspension, and payment tracking will appear here."
      />
    </section>
  );
}
