import type { ReactNode } from "react";
import { AppShell } from "@/components/layout/app-shell";
import { requireServerSession } from "@/lib/server-session";

export const dynamic = "force-dynamic";

export default async function ProtectedAppLayout({ children }: { children: ReactNode }) {
  const ctx = await requireServerSession();

  return (
    <AppShell cafeteriaName={ctx.cafeteria.name} userFullName={ctx.user.fullName} role={ctx.role}>
      {children}
    </AppShell>
  );
}
