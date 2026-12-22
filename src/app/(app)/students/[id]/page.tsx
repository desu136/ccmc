import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeftIcon, WalletIcon } from "@/components/ui/icons";
import { StatusBadge } from "@/components/ui/status-badge";
import { TransactionList } from "@/features/balance/components/transaction-list";
import { listStudentTransactions } from "@/features/balance/service";
import { StudentBalanceActions } from "@/features/students/components/student-balance-actions";
import { StudentForm } from "@/features/students/components/student-form";
import { StudentStatusActions } from "@/features/students/components/student-status-actions";
import { getStudentDetail } from "@/features/students/service";
import { requirePageSession } from "@/lib/auth-guard";
import { getDb } from "@/lib/db";
import { NotFoundError, ValidationError } from "@/lib/errors";
import { formatMoney } from "@/lib/money";
import { formatTimestampInTimeZone } from "@/lib/time";

export const dynamic = "force-dynamic";

export default async function StudentDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const ctx = await requirePageSession("students:read");
  const { id } = await params;

  const db = getDb();
  let student;
  try {
    student = await getStudentDetail(db, ctx, id);
  } catch (error) {
    if (error instanceof NotFoundError || error instanceof ValidationError) {
      notFound();
    }
    throw error;
  }

  const transactions = await listStudentTransactions(db, ctx, student.id, { pageSize: 50 });

  return (
    <section className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <Link
          href="/students"
          className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3 py-1.5 text-xs font-semibold text-stone-900 shadow-2xs hover:bg-stone-50 sm:min-h-10 sm:px-3.5 sm:text-sm"
        >
          <ArrowLeftIcon className="h-4 w-4" />
          <span>Back to students</span>
        </Link>
        <StatusBadge status={student.status} />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="rounded-2xl border border-stone-200/90 bg-white p-5 shadow-xs sm:p-6 lg:col-span-7">
          <span className="inline-block rounded-lg bg-stone-100 px-2.5 py-1 font-mono text-xs font-bold text-stone-800 tabular-nums">
            {student.studentNumber}
          </span>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-stone-900">
            {student.fullName}
          </h1>
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-stone-600">
            <span>{student.phone ? `Phone: ${student.phone}` : "No phone recorded"}</span>
            <span className="tabular-nums">
              Registered:{" "}
              {formatTimestampInTimeZone(new Date(student.createdAt), ctx.cafeteria.timezone)}
            </span>
          </div>
          <p className="mt-2 text-xs font-semibold uppercase tracking-wide text-stone-500 tabular-nums">
            {student.transactionCount} balance{" "}
            {student.transactionCount === 1 ? "transaction" : "transactions"}
          </p>
        </div>

        <div className="flex flex-col justify-between gap-4 rounded-2xl border border-emerald-900/15 bg-emerald-900 p-5 text-white shadow-sm sm:p-6 lg:col-span-5">
          <div>
            <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-emerald-100">
              <span>Current balance</span>
              <WalletIcon className="h-4 w-4 text-amber-200" />
            </div>
            <p className="mt-2 text-3xl font-bold tracking-tight tabular-nums">
              {formatMoney(student.balance, student.currencyCode)}
            </p>
          </div>
          <div className="rounded-xl bg-white p-3 text-stone-900">
            <StudentBalanceActions
              student={{
                id: student.id,
                studentNumber: student.studentNumber,
                fullName: student.fullName,
                balance: student.balance,
                currencyCode: student.currencyCode,
                status: student.status,
              }}
            />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
        <div className="space-y-3 lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-bold tracking-tight text-stone-900">
              Transaction history ({transactions.total})
            </h2>
            <Link
              href={`/transactions?studentId=${student.id}`}
              className="text-sm font-semibold text-emerald-900 underline underline-offset-2 hover:text-emerald-950"
            >
              Filter in full ledger
            </Link>
          </div>
          <TransactionList
            items={transactions.items}
            cafeteriaTimezone={ctx.cafeteria.timezone}
            showStudent={false}
            allowAdjustment
            emptyTitle="No balance transactions yet"
            emptyDescription="Use Add balance or Deduct balance above to record the first transaction."
          />
        </div>

        <div className="space-y-5 lg:col-span-4">
          <div className="rounded-2xl border border-stone-200/90 bg-white p-5 shadow-xs">
            <h2 className="mb-4 text-lg font-semibold text-stone-900">Edit student</h2>
            <StudentForm
              mode="edit"
              studentId={student.id}
              initialFullName={student.fullName}
              initialPhone={student.phone}
            />
          </div>

          <div className="rounded-2xl border border-stone-200/90 bg-white p-5 shadow-xs">
            <h2 className="mb-3 text-lg font-semibold text-stone-900">Student status</h2>
            <StudentStatusActions
              studentId={student.id}
              studentName={student.fullName}
              studentNumber={student.studentNumber}
              status={student.status}
            />
          </div>
        </div>
      </div>
    </section>
  );
}
