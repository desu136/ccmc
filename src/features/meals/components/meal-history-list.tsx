"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { FormField } from "@/components/ui/form-field";
import { StatusBadge } from "@/components/ui/status-badge";
import { voidMealAction } from "@/features/meals/actions";
import type { MealHistoryItemDto } from "@/features/meals/service";
import { formatTimestampInTimeZone } from "@/lib/time";

export interface MealHistoryListProps {
  items: MealHistoryItemDto[];
  cafeteriaTimezone: string;
  canVoid: boolean;
  showStudent?: boolean;
  emptyMessage?: string;
}

/**
 * Displays served and voided meal records with owner-only voiding (required reason +
 * confirmation dialog) while keeping voided rows visible and immutable.
 */
export function MealHistoryList({
  items,
  cafeteriaTimezone,
  canVoid,
  showStudent = false,
  emptyMessage = "No meal records found.",
}: MealHistoryListProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [activeVoidId, setActiveVoidId] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const [confirmTarget, setConfirmTarget] = useState<MealHistoryItemDto | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  function startVoidFlow(item: MealHistoryItemDto) {
    setError(null);
    setNotice(null);
    setActiveVoidId(item.id);
    setReason("");
  }

  function cancelVoidFlow() {
    setActiveVoidId(null);
    setReason("");
    setConfirmTarget(null);
    setError(null);
  }

  function requestConfirmation(item: MealHistoryItemDto) {
    const trimmed = reason.trim();
    if (trimmed.length < 3) {
      setError("Please enter a void reason of at least 3 characters.");
      return;
    }
    setError(null);
    setConfirmTarget(item);
  }

  function handleConfirmVoid() {
    if (!confirmTarget) return;
    const target = confirmTarget;
    const trimmedReason = reason.trim();
    setConfirmTarget(null);
    setError(null);

    startTransition(async () => {
      const result = await voidMealAction({
        mealRecordId: target.id,
        reason: trimmedReason,
      });
      if (!result.ok) {
        setError(result.error);
        return;
      }

      setActiveVoidId(null);
      setReason("");
      setNotice(
        `${target.mealTypeName} on ${target.serviceDate} was voided. You may record a replacement meal on Meal Check if eligible.`,
      );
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
          className="flex flex-col gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm text-emerald-950 sm:flex-row sm:items-center sm:justify-between"
        >
          <p className="font-medium">{notice}</p>
          <Link
            href="/meal-check"
            className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-lg bg-emerald-900 px-3.5 py-2 text-sm font-semibold text-white hover:bg-emerald-800"
          >
            Go to Meal Check
          </Link>
        </div>
      ) : null}

      {items.length === 0 ? (
        <p className="text-sm text-slate-600">{emptyMessage}</p>
      ) : (
        <ul className="space-y-3">
          {items.map((item) => {
            const isEditingThis = activeVoidId === item.id;
            const servedTime = formatTimestampInTimeZone(
              new Date(item.servedAt),
              cafeteriaTimezone,
            );
            const voidedTime = item.voidedAt
              ? formatTimestampInTimeZone(new Date(item.voidedAt), cafeteriaTimezone)
              : null;

            return (
              <li
                key={item.id}
                className={[
                  "rounded-xl border p-4",
                  item.status === "VOIDED"
                    ? "border-red-200 bg-red-50/50"
                    : "border-slate-200 bg-white",
                ].join(" ")}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-base font-semibold text-slate-900">
                      {item.mealTypeName} &middot; {item.serviceDate}
                    </p>
                    {showStudent ? (
                      <p className="mt-0.5 text-sm font-medium text-slate-800">
                        <Link
                          href={`/students/${item.studentId}`}
                          className="underline decoration-slate-400 underline-offset-2 hover:text-slate-950"
                        >
                          {item.studentName}
                        </Link>{" "}
                        <span className="text-slate-600">({item.studentNumber})</span>
                      </p>
                    ) : null}
                    <p className="mt-1 text-xs text-slate-600">
                      Served {servedTime} by {item.servedByName}
                    </p>
                  </div>
                  <StatusBadge status={item.status} />
                </div>

                {item.status === "VOIDED" ? (
                  <div className="mt-3 rounded-lg border border-red-200 bg-white px-3 py-2 text-xs text-red-950">
                    <p className="font-semibold">
                      Voided {voidedTime ? `${voidedTime} ` : ""}by{" "}
                      {item.voidedByName ?? "Unknown user"}
                    </p>
                    <p className="mt-1">Reason: {item.voidReason ?? "No reason recorded"}</p>
                  </div>
                ) : null}

                {item.status === "SERVED" && canVoid ? (
                  <div className="mt-3">
                    {!isEditingThis ? (
                      <Button
                        type="button"
                        variant="secondary"
                        disabled={isPending}
                        onClick={() => startVoidFlow(item)}
                        className="w-full sm:w-auto"
                      >
                        Void meal
                      </Button>
                    ) : (
                      <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
                        <FormField
                          id={`void-reason-${item.id}`}
                          label="Reason for voiding"
                          name="voidReason"
                          value={reason}
                          onChange={(e) => setReason(e.target.value)}
                          placeholder="e.g. Wrong student selected"
                          required
                          disabled={isPending}
                        />
                        <div className="flex flex-col gap-2 sm:flex-row">
                          <Button
                            type="button"
                            variant="danger"
                            disabled={isPending}
                            onClick={() => requestConfirmation(item)}
                            className="w-full sm:w-auto"
                          >
                            Confirm void
                          </Button>
                          <Button
                            type="button"
                            variant="secondary"
                            disabled={isPending}
                            onClick={cancelVoidFlow}
                            className="w-full sm:w-auto"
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
      )}

      <ConfirmDialog
        open={confirmTarget !== null}
        title="Void meal record?"
        description={
          confirmTarget
            ? `Void ${confirmTarget.mealTypeName} for ${confirmTarget.studentName} (${confirmTarget.serviceDate})? Reason: "${reason.trim()}". The voided record will stay in history.`
            : ""
        }
        confirmLabel="Void meal"
        cancelLabel="Keep record"
        isDestructive
        isPending={isPending}
        onConfirm={handleConfirmVoid}
        onCancel={() => setConfirmTarget(null)}
      />
    </div>
  );
}
