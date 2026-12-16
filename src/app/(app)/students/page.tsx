import { EmptyState } from "@/components/ui/feedback-states";
import { requirePageSession } from "@/lib/auth-guard";

export const dynamic = "force-dynamic";

export default async function StudentsPage() {
  await requirePageSession("students:read");

  return (
    <section className="space-y-4">
      <h1 className="text-xl font-semibold text-slate-900">Students</h1>
      <EmptyState
        title="Student management coming in Task 7"
        description="Student registration, editing, and status controls will be available here."
      />
    </section>
  );
}
