import { redirect } from "next/navigation";
import { LoginForm } from "@/features/auth/components/login-form";
import { getCurrentSession } from "@/lib/session";
import { UI_STRINGS } from "@/lib/strings";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  const session = await getCurrentSession();
  if (session) {
    redirect("/meal-check");
  }

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center px-4 py-8">
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          {UI_STRINGS.auth.signInTitle}
        </h1>
        <p className="mt-1 text-base text-slate-600">{UI_STRINGS.auth.signInSubtitle}</p>
        <LoginForm />
      </div>
    </main>
  );
}
