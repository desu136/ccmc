import { redirect } from "next/navigation";
import { UtensilsIcon } from "@/components/ui/icons";
import { LoginForm } from "@/features/auth/components/login-form";
import { getServerSession } from "@/lib/server-session";
import { UI_STRINGS } from "@/lib/strings";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  const session = await getServerSession();
  if (session) {
    redirect("/dashboard");
  }

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center px-4 py-10">
      <div className="rounded-3xl border border-stone-200/90 bg-white p-6 shadow-lg shadow-stone-900/5 sm:p-8">
        <div className="mb-5 flex items-center gap-3">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-emerald-900 text-amber-100 shadow-xs">
            <UtensilsIcon className="h-6 w-6" />
          </div>
          <div className="min-w-0">
            <h1 className="text-xl font-bold tracking-tight text-stone-900 sm:text-2xl">
              {UI_STRINGS.auth.signInTitle}
            </h1>
            <p className="mt-0.5 text-sm text-stone-600">{UI_STRINGS.auth.signInSubtitle}</p>
          </div>
        </div>
        <LoginForm />
      </div>
    </main>
  );
}
