"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { StatusBadge } from "@/components/ui/status-badge";
import { deactivateStaffAction, reactivateStaffAction } from "@/features/staff/actions";
import type { StaffAccountDto } from "@/features/staff/service";

export interface StaffListProps {
  accounts: StaffAccountDto[];
  currentUserId: string;
}

/**
 * Displays cafeteria OWNER and STAFF accounts with deactivate (ending active
 * sessions) and reactivate controls, preventing owner self-lockout.
 */
export function StaffList({ accounts, currentUserId }: StaffListProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [confirmDeactivate, setConfirmDeactivate] = useState<StaffAccountDto | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  function handleConfirmDeactivate() {
    if (!confirmDeactivate) return;
    const target = confirmDeactivate;
    setConfirmDeactivate(null);
    setError(null);
    setNotice(null);

    startTransition(async () => {
      const result = await deactivateStaffAction(target.userId);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setNotice(`${target.fullName} was deactivated and signed out of all active sessions.`);
      router.refresh();
    });
  }

  function handleReactivate(account: StaffAccountDto) {
    setError(null);
    setNotice(null);

    startTransition(async () => {
      const result = await reactivateStaffAction(account.userId);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setNotice(`${account.fullName} was reactivated and can sign in again.`);
      router.refresh();
    });
  }

  return (
    <div className="space-y-3">
      {error ? (
        <div
          role="alert"
          className="rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm font-medium text-red-900"
        >
          {error}
        </div>
      ) : null}

      {notice ? (
        <div
          role="status"
          className="rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-950"
        >
          {notice}
        </div>
      ) : null}

      <ul className="space-y-3">
        {accounts.map((account) => {
          const isSelf = account.userId === currentUserId;
          return (
            <li
              key={account.userId}
              className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-base font-semibold text-slate-900">{account.fullName}</p>
                  <StatusBadge status={account.isActive ? "ACTIVE" : "INACTIVE"} />
                </div>
                <p className="mt-0.5 truncate text-sm text-slate-600">
                  {account.email} &middot; {account.role}
                </p>
              </div>

              <div className="shrink-0">
                {isSelf ? (
                  <span className="inline-flex min-h-11 items-center rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-600">
                    Your account
                  </span>
                ) : account.isActive ? (
                  <Button
                    type="button"
                    variant="danger"
                    disabled={isPending}
                    onClick={() => setConfirmDeactivate(account)}
                    className="w-full sm:w-auto"
                  >
                    Deactivate
                  </Button>
                ) : (
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={isPending}
                    onClick={() => handleReactivate(account)}
                    className="w-full sm:w-auto"
                  >
                    Reactivate
                  </Button>
                )}
              </div>
            </li>
          );
        })}
      </ul>

      <ConfirmDialog
        open={confirmDeactivate !== null}
        title="Deactivate staff account?"
        description={
          confirmDeactivate
            ? `Deactivate ${confirmDeactivate.fullName} (${confirmDeactivate.email})? They will be signed out immediately and cannot sign in until reactivated.`
            : ""
        }
        confirmLabel="Deactivate"
        cancelLabel="Keep active"
        isDestructive
        isPending={isPending}
        onConfirm={handleConfirmDeactivate}
        onCancel={() => setConfirmDeactivate(null)}
      />
    </div>
  );
}
