import { requirePageSession } from "@/lib/auth-guard";
import { LogoutButton } from "@/features/auth/components/logout-button";

export const dynamic = "force-dynamic";

export default async function MealCheckPage() {
  const ctx = await requirePageSession("meals:record");

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md flex-col px-4 py-6">
      <header className="flex items-center justify-between gap-3 border-b border-slate-200 pb-4">
        <div>
          <h1 className="text-lg font-semibold text-slate-900">{ctx.cafeteria.name}</h1>
          <p className="text-xs text-slate-600">
            {ctx.user.fullName} ({ctx.role})
          </p>
        </div>
        <LogoutButton />
      </header>

      <section className="mt-6 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <h2 className="text-base font-medium text-slate-900">Meal Check</h2>
        <p className="mt-1 text-sm text-slate-600">
          Student search and meal recording will be added in upcoming tasks.
        </p>
      </section>
    </main>
  );
}
