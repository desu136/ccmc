import { EmptyState } from "@/components/ui/feedback-states";
import { requirePageSession } from "@/lib/auth-guard";

export const dynamic = "force-dynamic";

export default async function StaffPage() {
  await requirePageSession("staff:manage");

  return (
    <section className="space-y-4">
      <h1 className="text-xl font-semibold text-slate-900">Staff Accounts</h1>
      <EmptyState
        title="Staff management coming in Task 16"
        description="Owner controls to create, deactivate, and reactivate staff accounts will appear here."
      />
    </section>
  );
}
