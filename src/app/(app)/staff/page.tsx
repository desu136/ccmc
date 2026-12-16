import { StaffCreateForm } from "@/features/staff/components/staff-create-form";
import { StaffList } from "@/features/staff/components/staff-list";
import { listStaffAccounts } from "@/features/staff/service";
import { requirePageSession } from "@/lib/auth-guard";
import { getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function StaffPage() {
  const ctx = await requirePageSession("staff:manage");
  const accounts = await listStaffAccounts(getDb(), ctx);

  return (
    <section className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold text-slate-900">Staff Accounts</h1>
        <p className="text-sm text-slate-600">
          Create staff accounts for {ctx.cafeteria.name}. Deactivating an account ends its active
          sessions immediately.
        </p>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="mb-4 text-lg font-semibold text-slate-900">Add staff member</h2>
        <StaffCreateForm />
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="mb-3 text-lg font-semibold text-slate-900">
          Cafeteria accounts ({accounts.length})
        </h2>
        <StaffList accounts={accounts} currentUserId={ctx.user.id} />
      </div>
    </section>
  );
}
