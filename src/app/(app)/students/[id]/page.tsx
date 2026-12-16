import Link from "next/link";
import { notFound } from "next/navigation";
import { StatusBadge } from "@/components/ui/status-badge";
import { listContracts } from "@/features/contracts/service";
import { MealHistoryList } from "@/features/meals/components/meal-history-list";
import { listStudentMealHistory } from "@/features/meals/service";
import { StudentForm } from "@/features/students/components/student-form";
import { StudentStatusActions } from "@/features/students/components/student-status-actions";
import { getStudentDetail } from "@/features/students/service";
import { requirePageSession } from "@/lib/auth-guard";
import { getDb } from "@/lib/db";
import { NotFoundError, ValidationError } from "@/lib/errors";
import { formatMoney } from "@/lib/money";
import { hasPermission } from "@/lib/permissions";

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

  const [studentContracts, mealHistory] = await Promise.all([
    listContracts(db, ctx, { studentId: student.id, pageSize: 25 }),
    listStudentMealHistory(db, ctx, student.id, { pageSize: 25 }),
  ]);
  const canVoid = hasPermission(ctx.role, "meals:void");

  return (
    <section className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <Link
          href="/students"
          className="inline-flex min-h-11 items-center justify-center rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-900 hover:bg-slate-100"
        >
          Back to students
        </Link>
        <StatusBadge status={student.status} />
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <p className="text-sm font-semibold text-slate-600">{student.studentNumber}</p>
        <h1 className="mt-1 text-2xl font-semibold text-slate-900">{student.fullName}</h1>
        <p className="mt-1 text-sm text-slate-600">
          {student.phone ? `Phone: ${student.phone}` : "No phone number recorded"}
        </p>

        <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-slate-200 pt-4 text-sm">
          <div>
            <dt className="text-slate-600">Contracts</dt>
            <dd className="text-base font-semibold text-slate-900">{student.contractCount}</dd>
          </div>
          <div>
            <dt className="text-slate-600">Meal records</dt>
            <dd className="text-base font-semibold text-slate-900">{student.mealRecordCount}</dd>
          </div>
        </dl>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-slate-900">Contracts</h2>
          <Link
            href={`/contracts/new?studentId=${student.id}`}
            className="inline-flex min-h-11 items-center justify-center rounded-lg bg-slate-900 px-3.5 py-2 text-sm font-semibold text-white hover:bg-slate-800"
          >
            New contract
          </Link>
        </div>
        {studentContracts.items.length === 0 ? (
          <p className="text-sm text-slate-600">No contracts yet for this student.</p>
        ) : (
          <ul className="space-y-2.5">
            {studentContracts.items.map((contract) => (
              <li key={contract.id}>
                <Link
                  href={`/contracts/${contract.id}`}
                  className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 p-3 hover:border-slate-400"
                >
                  <div>
                    <p className="text-sm font-semibold text-slate-900">
                      {contract.startDate} to {contract.endDate}
                    </p>
                    <p className="text-xs text-slate-600">
                      Paid {formatMoney(contract.confirmedTotal, contract.currencyCode)} /{" "}
                      {formatMoney(contract.totalAmount, contract.currencyCode)}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <StatusBadge status={contract.status} />
                    {contract.isExpired ? <StatusBadge status="EXPIRED" /> : null}
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold text-slate-900">Meal history</h2>
          <Link
            href="/meals/history"
            className="inline-flex min-h-11 items-center justify-center rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-900 hover:bg-slate-100"
          >
            History by date
          </Link>
        </div>
        <MealHistoryList
          items={mealHistory.items}
          cafeteriaTimezone={ctx.cafeteria.timezone}
          canVoid={canVoid}
          emptyMessage="No meals recorded yet for this student."
        />
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="mb-4 text-lg font-semibold text-slate-900">Edit student</h2>
        <StudentForm
          mode="edit"
          studentId={student.id}
          initialFullName={student.fullName}
          initialPhone={student.phone}
        />
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="mb-3 text-lg font-semibold text-slate-900">Student status</h2>
        <StudentStatusActions
          studentId={student.id}
          studentName={student.fullName}
          studentNumber={student.studentNumber}
          status={student.status}
        />
      </div>
    </section>
  );
}
