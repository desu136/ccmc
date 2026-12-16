import Link from "next/link";
import { EmptyState } from "@/components/ui/feedback-states";
import { StatusBadge } from "@/components/ui/status-badge";
import { listContracts } from "@/features/contracts/service";
import { requirePageSession } from "@/lib/auth-guard";
import { getDb } from "@/lib/db";
import { formatMoney } from "@/lib/money";

export const dynamic = "force-dynamic";

export default async function ContractsPage() {
  const ctx = await requirePageSession("contracts:read");
  const result = await listContracts(getDb(), ctx, { page: 1, pageSize: 25 });

  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Contracts</h1>
          <p className="text-sm text-slate-600">{result.total} total</p>
        </div>
        <Link
          href="/contracts/new"
          className="inline-flex min-h-12 items-center justify-center rounded-lg bg-slate-900 px-4 py-2.5 text-base font-semibold text-white transition hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
        >
          New contract
        </Link>
      </div>

      {result.items.length === 0 ? (
        <EmptyState
          title="No contracts yet"
          description="Create a contract for a registered student to set dates, price, and permitted meals."
        />
      ) : (
        <ul className="space-y-3">
          {result.items.map((contract) => (
            <li key={contract.id}>
              <Link
                href={`/contracts/${contract.id}`}
                className="block rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-slate-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-base font-semibold text-slate-900">
                      {contract.studentName}
                    </p>
                    <p className="text-sm text-slate-600">
                      {contract.studentNumber} &middot; {contract.startDate} to {contract.endDate}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <StatusBadge status={contract.status} />
                    {contract.isExpired ? <StatusBadge status="EXPIRED" /> : null}
                  </div>
                </div>
                <p className="mt-2 text-sm font-medium text-slate-700">
                  Paid {formatMoney(contract.confirmedTotal, contract.currencyCode)} /{" "}
                  {formatMoney(contract.totalAmount, contract.currencyCode)}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
