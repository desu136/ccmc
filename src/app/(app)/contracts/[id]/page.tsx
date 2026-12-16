import Link from "next/link";
import { notFound } from "next/navigation";
import { StatusBadge } from "@/components/ui/status-badge";
import { ContractForm } from "@/features/contracts/components/contract-form";
import { ContractStatusActions } from "@/features/contracts/components/contract-status-actions";
import { getContractDetail, listMealTypesForContracts } from "@/features/contracts/service";
import { PaymentForm } from "@/features/payments/components/payment-form";
import { PaymentList } from "@/features/payments/components/payment-list";
import { requirePageSession } from "@/lib/auth-guard";
import { getDb } from "@/lib/db";
import { NotFoundError, ValidationError } from "@/lib/errors";
import { formatMoney } from "@/lib/money";

export const dynamic = "force-dynamic";

export default async function ContractDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const ctx = await requirePageSession("contracts:read");
  const { id } = await params;
  const db = getDb();

  let contract;
  try {
    contract = await getContractDetail(db, ctx, id);
  } catch (error) {
    if (error instanceof NotFoundError || error instanceof ValidationError) {
      notFound();
    }
    throw error;
  }

  const mealTypes = await listMealTypesForContracts(db, ctx);

  return (
    <section className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <Link
          href={`/students/${contract.studentId}`}
          className="inline-flex min-h-11 items-center justify-center rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-900 hover:bg-slate-100"
        >
          Back to student
        </Link>
        <div className="flex items-center gap-2">
          <StatusBadge status={contract.status} />
          {contract.isExpired ? <StatusBadge status="EXPIRED" /> : null}
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <p className="text-sm font-semibold text-slate-600">{contract.studentNumber}</p>
        <h1 className="mt-1 text-2xl font-semibold text-slate-900">{contract.studentName}</h1>
        <p className="mt-1 text-sm text-slate-600">
          Period: {contract.startDate} to {contract.endDate} (inclusive)
        </p>

        <div className="mt-4 flex flex-wrap gap-2">
          {contract.meals.length === 0 ? (
            <span className="text-sm text-slate-500">No meals selected yet</span>
          ) : (
            contract.meals.map((meal) => (
              <span
                key={meal.id}
                className="rounded-md border border-slate-300 bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-900"
              >
                {meal.name}
              </span>
            ))
          )}
        </div>

        <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-slate-200 pt-4 text-sm sm:grid-cols-3">
          <div>
            <dt className="text-slate-600">Contract total</dt>
            <dd className="text-base font-semibold text-slate-900">
              {formatMoney(contract.totalAmount, contract.currencyCode)}
            </dd>
          </div>
          <div>
            <dt className="text-slate-600">Confirmed paid</dt>
            <dd className="text-base font-semibold text-emerald-800">
              {formatMoney(contract.confirmedTotal, contract.currencyCode)}
            </dd>
          </div>
          <div>
            <dt className="text-slate-600">Remaining</dt>
            <dd className="text-base font-semibold text-slate-900">
              {formatMoney(contract.remainingBalance, contract.currencyCode)}
            </dd>
          </div>
        </dl>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="mb-3 text-lg font-semibold text-slate-900">Contract status</h2>
        <ContractStatusActions contractId={contract.id} status={contract.status} />
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="mb-4 text-lg font-semibold text-slate-900">Payments</h2>
        <PaymentList payments={contract.payments} currencyCode={contract.currencyCode} />
      </div>

      {contract.status !== "CANCELLED" ? (
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="mb-4 text-lg font-semibold text-slate-900">Record payment</h2>
          <PaymentForm
            contractId={contract.id}
            currencyCode={contract.currencyCode}
            suggestedAmount={contract.remainingBalance}
          />
        </div>
      ) : null}

      {contract.status === "DRAFT" ? (
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="mb-4 text-lg font-semibold text-slate-900">Edit draft contract</h2>
          <ContractForm
            mode="edit"
            contractId={contract.id}
            mealTypes={mealTypes}
            currencyCode={contract.currencyCode}
            initialStartDate={contract.startDate}
            initialEndDate={contract.endDate}
            initialTotalAmount={contract.totalAmount}
            initialMealTypeIds={contract.meals.map((m) => m.id)}
          />
        </div>
      ) : null}
    </section>
  );
}
