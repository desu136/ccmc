import type { ReactNode } from "react";
import { AppShell } from "@/components/ui/app-shell";
import { requirePageSession } from "@/lib/auth-guard";

export const dynamic = "force-dynamic";

export default async function ProtectedAppLayout({ children }: { children: ReactNode }) {
  const ctx = await requirePageSession();

  return (
    <AppShell cafeteriaName={ctx.cafeteria.name} userFullName={ctx.user.fullName} role={ctx.role}>
      {children}
    </AppShell>
  );
}
