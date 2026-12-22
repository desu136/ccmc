"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EmptyState, StatusBanner } from "@/components/ui/feedback-states";
import { FormField } from "@/components/ui/form-field";
import { ArrowDownLeftIcon, ArrowUpRightIcon } from "@/components/ui/icons";
import { StatusBadge } from "@/components/ui/status-badge";
import { adjustTransactionApi as adjustTransactionAction } from "@/features/balance/api";
import type { BalanceTransactionDto } from "@cafeteria/contracts";
import { formatMoney } from "@/lib/money";
import { formatTimestampInTimeZone } from "@/lib/time";

export interface TransactionListProps {
  items: BalanceTransactionDto[];
  cafeteriaTimezone: string;
  showStudent?: boolean;
  allowAdjustment?: boolean;
  emptyTitle?: string;
  emptyDescription?: string;
}

/**
 * Displays balance transactions as mobile-first cards (< md) and a clean desktop
 * table (md+), with an append-only adjustment workflow for corrections.
 */
export function TransactionList({
  items,
  cafeteriaTimezone,
  showStudent = true,
  allowAdjustment = false,
  emptyTitle = "No transactions yet",
  emptyDescription = "Credits and deductions will appear here as they are recorded.",
}: TransactionListProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [adjustingId, setAdjustingId] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const [confirmTarget, setConfirmTarget] = useState<BalanceTransactionDto | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  function startAdjustment(tx: BalanceTransactionDto) {
    setError(null);
    setNotice(null);
    setAdjustingId(tx.id);
    setReason("");
  }

  function requestConfirmation(tx: BalanceTransactionDto) {
    if (reason.trim().length < 3) {
      setError("Please enter an adjustment reason of at least 3 characters.");
      return;
    }
    setError(null);
    setConfirmTarget(tx);
  }

  function handleConfirmAdjustment() {
    if (!confirmTarget) return;
    const target = confirmTarget;
    const trimmedReason = reason.trim();
    setConfirmTarget(null);
    setError(null);

    startTransition(async () => {
      const result = await adjustTransactionAction({
        transactionId: target.id,
        reason: trimmedReason,
      });

      if (!result.ok) {
        setError(result.error);
        return;
      }

      setAdjustingId(null);
      setReason("");
      setNotice(
        `Recorded adjustment for ${target.studentName}. New balance: ${formatMoney(result.newBalance, result.currencyCode)}.`,
      );
      router.refresh();
    });
  }

  if (items.length === 0) {
    return <EmptyState title={emptyTitle} description={emptyDescription} />;
  }

  return (
    <div className="space-y-3">
      {error ? <StatusBanner tone="validation-error" message={error} /> : null}
      {notice ? <StatusBanner tone="success" message={notice} /> : null}

      {/* Mobile card list (< md) */}
      <ul className="space-y-2.5 md:hidden">
        {items.map((tx) => {
          const isCredit = tx.type === "CREDIT";
          const formattedTime = formatTimestampInTimeZone(new Date(tx.createdAt), cafeteriaTimezone);
          const isAdjustingThis = adjustingId === tx.id;

          return (
            <li
              key={tx.id}
              className="rounded-2xl border border-stone-200 bg-white p-3.5 shadow-2xs"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex min-w-0 items-start gap-2.5">
                  <span
                    className={[
                      "mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl",
                      isCredit ? "bg-emerald-50 text-emerald-800" : "bg-rose-50 text-rose-700",
                    ].join(" ")}
                  >
                    {isCredit ? (
                      <ArrowDownLeftIcon className="h-4 w-4" />
                    ) : (
                      <ArrowUpRightIcon className="h-4 w-4" />
                    )}
                  </span>
                  <div className="min-w-0">
                    {showStudent ? (
                      <Link
                        href={`/students/${tx.studentId}`}
                        className="block truncate text-sm font-semibold text-stone-900 underline decoration-stone-300 underline-offset-2"
                      >
                        {tx.studentName}
                      </Link>
                    ) : null}
                    <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                      <StatusBadge status={tx.type} />
                      {showStudent ? (
                        <span className="font-mono text-[11px] font-semibold text-stone-600 tabular-nums">
                          {tx.studentNumber}
                        </span>
                      ) : null}
                    </div>
                  </div>
                </div>

                <p
                  className={[
                    "shrink-0 text-sm font-bold tabular-nums",
                    isCredit ? "text-emerald-800" : "text-rose-700",
                  ].join(" ")}
                >
                  {isCredit ? "+" : "−"} {formatMoney(tx.amount, tx.currencyCode)}
                </p>
              </div>

              {tx.description ? (
                <p className="mt-2 rounded-lg bg-stone-50 px-2.5 py-1.5 text-xs text-stone-700">
                  {tx.description}
                </p>
              ) : null}

              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-stone-500 tabular-nums">
                <span>{formattedTime}</span>
                <span>by {tx.createdByName}</span>
              </div>

              {allowAdjustment ? (
                <div className="mt-2.5 border-t border-stone-100 pt-2.5">
                  {!isAdjustingThis ? (
                    <Button
                      type="button"
                      variant="secondary"
                      disabled={isPending}
                      onClick={() => startAdjustment(tx)}
                      className="min-h-10 w-full py-1.5 text-xs"
                    >
                      Record adjustment
                    </Button>
                  ) : (
                    <div className="space-y-2.5 rounded-xl border border-stone-200 bg-stone-50 p-3">
                      <FormField
                        id={`adjust-reason-mobile-${tx.id}`}
                        name="reason"
                        type="text"
                        label="Adjustment reason"
                        placeholder="e.g. Entered wrong amount"
                        value={reason}
                        onChange={(e) => setReason(e.target.value)}
                        disabled={isPending}
                      />
                      <div className="flex flex-col gap-2">
                        <Button
                          type="button"
                          variant="danger"
                          disabled={isPending}
                          onClick={() => requestConfirmation(tx)}
                          fullWidth
                        >
                          Continue
                        </Button>
                        <Button
                          type="button"
                          variant="secondary"
                          disabled={isPending}
                          onClick={() => setAdjustingId(null)}
                          fullWidth
                        >
                          Cancel
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>

      {/* Desktop table (md+) */}
      <div className="hidden overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-2xs md:block">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-stone-200 bg-stone-50/90 text-xs font-semibold uppercase tracking-wide text-stone-600">
                {showStudent ? <th className="px-4 py-3">Student</th> : null}
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Description</th>
                <th className="px-4 py-3">Recorded by</th>
                <th className="px-4 py-3">Date &amp; time</th>
                <th className="px-4 py-3 text-right">Amount</th>
                {allowAdjustment ? <th className="px-4 py-3 text-right">Action</th> : null}
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {items.map((tx) => {
                const isCredit = tx.type === "CREDIT";
                const formattedTime = formatTimestampInTimeZone(
                  new Date(tx.createdAt),
                  cafeteriaTimezone,
                );
                const isAdjustingThis = adjustingId === tx.id;

                return (
                  <tr key={tx.id} className="align-top transition hover:bg-stone-50/60">
                    {showStudent ? (
                      <td className="px-4 py-3">
                        <Link
                          href={`/students/${tx.studentId}`}
                          className="font-semibold text-stone-900 underline decoration-stone-300 underline-offset-2 hover:text-emerald-900"
                        >
                          {tx.studentName}
                        </Link>
                        <p className="font-mono text-xs text-stone-500 tabular-nums">
                          {tx.studentNumber}
                        </p>
                      </td>
                    ) : null}
                    <td className="px-4 py-3">
                      <StatusBadge status={tx.type} />
                    </td>
                    <td className="max-w-xs px-4 py-3 text-stone-700">
                      {tx.description ? (
                        <span>{tx.description}</span>
                      ) : (
                        <span className="text-stone-400">—</span>
                      )}
                      {isAdjustingThis ? (
                        <div className="mt-2 space-y-2 rounded-xl border border-stone-200 bg-stone-50 p-2.5">
                          <FormField
                            id={`adjust-reason-desktop-${tx.id}`}
                            name="reason"
                            type="text"
                            label="Adjustment reason"
                            placeholder="e.g. Entered wrong amount"
                            value={reason}
                            onChange={(e) => setReason(e.target.value)}
                            disabled={isPending}
                          />
                          <div className="flex gap-2">
                            <Button
                              type="button"
                              variant="danger"
                              disabled={isPending}
                              onClick={() => requestConfirmation(tx)}
                              className="min-h-10 px-3 py-1.5 text-xs"
                            >
                              Continue
                            </Button>
                            <Button
                              type="button"
                              variant="secondary"
                              disabled={isPending}
                              onClick={() => setAdjustingId(null)}
                              className="min-h-10 px-3 py-1.5 text-xs"
                            >
                              Cancel
                            </Button>
                          </div>
                        </div>
                      ) : null}
                    </td>
                    <td className="px-4 py-3 text-stone-600">{tx.createdByName}</td>
                    <td className="px-4 py-3 text-stone-600 tabular-nums">{formattedTime}</td>
                    <td
                      className={[
                        "px-4 py-3 text-right font-bold whitespace-nowrap tabular-nums",
                        isCredit ? "text-emerald-800" : "text-rose-700",
                      ].join(" ")}
                    >
                      {isCredit ? "+" : "−"} {formatMoney(tx.amount, tx.currencyCode)}
                    </td>
                    {allowAdjustment ? (
                      <td className="px-4 py-3 text-right">
                        {!isAdjustingThis ? (
                          <Button
                            type="button"
                            variant="secondary"
                            disabled={isPending}
                            onClick={() => startAdjustment(tx)}
                            className="min-h-9 px-3 py-1 text-xs"
                          >
                            Adjust
                          </Button>
                        ) : null}
                      </td>
                    ) : null}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <ConfirmDialog
        open={confirmTarget !== null}
        title="Record offsetting adjustment?"
        description={
          confirmTarget
            ? `This will append a new ${confirmTarget.type === "CREDIT" ? "DEBIT" : "CREDIT"} transaction of ${formatMoney(confirmTarget.amount, confirmTarget.currencyCode)} for ${confirmTarget.studentName} with reason "${reason.trim()}". Historical entries remain unchanged.`
            : ""
        }
        confirmLabel="Confirm adjustment"
        cancelLabel="Cancel"
        isDestructive
        isPending={isPending}
        onConfirm={handleConfirmAdjustment}
        onCancel={() => setConfirmTarget(null)}
      />
    </div>
  );
}
