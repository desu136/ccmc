import Link from "next/link";
import { ContractForm } from "@/features/contracts/components/contract-form";
import { listMealTypesForContracts } from "@/features/contracts/service";
import { getStudentDetail, listStudents } from "@/features/students/service";
import { requirePageSession } from "@/lib/auth-guard";
import { getDb } from "@/lib/db";
import { NotFoundError, ValidationError } from "@/lib/errors";

export const dynamic = "force-dynamic";

export default async function NewContractPage({
  searchParams,
}: {
  searchParams: Promise<{ studentId?: string }>;
}) {
  const ctx = await requirePageSession("contracts:write");
  const params = await searchParams;
  const db = getDb();

  const mealTypes = await listMealTypesForContracts(db, ctx);

  let preselectedStudent: { id: string; studentNumber: string; fullName: string } | null = null;
  if (params.studentId) {
    try {
      const detail = await getStudentDetail(db, ctx, params.studentId);
      preselectedStudent = {
        id: detail.id,
        studentNumber: detail.studentNumber,
        fullName: detail.fullName,
      };
    } catch (error) {
      if (!(error instanceof NotFoundError || error instanceof ValidationError)) {
        throw error;
      }
    }
  }

  const studentOptions = preselectedStudent
    ? []
    : (await listStudents(db, ctx, { page: 1, pageSize: 100 })).items.map((s) => ({
        id: s.id,
        studentNumber: s.studentNumber,
        fullName: s.fullName,
      }));

  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-xl font-semibold text-slate-900">New contract</h1>
        <Link
          href={preselectedStudent ? `/students/${preselectedStudent.id}` : "/contracts"}
          className="inline-flex min-h-11 items-center justify-center rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-900 hover:bg-slate-100"
        >
          Back
        </Link>
      </div>

      {preselectedStudent ? (
        <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm">
          <p className="font-semibold text-slate-900">{preselectedStudent.fullName}</p>
          <p className="text-slate-600">{preselectedStudent.studentNumber}</p>
        </div>
      ) : null}

      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <ContractForm
          mode="create"
          studentId={preselectedStudent?.id}
          studentOptions={studentOptions}
          mealTypes={mealTypes}
          currencyCode={ctx.cafeteria.currencyCode}
        />
      </div>
    </section>
  );
}
