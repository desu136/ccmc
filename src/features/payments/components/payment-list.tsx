"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { StatusBanner } from "@/components/ui/feedback-states";
import { FormField } from "@/components/ui/form-field";
import { StatusBadge } from "@/components/ui/status-badge";
import type { ContractPaymentSummaryDto } from "@/features/contracts/service";
import {
  confirmPaymentAction,
  markPaymentFailedAction,
  refundPaymentAction,
} from "@/features/payments/actions";
import { formatMoney } from "@/lib/money";

export interface PaymentListProps {
  payments: ContractPaymentSummaryDto[];
  currencyCode: string;
}

export function PaymentList({ payments, currencyCode }: PaymentListProps) {
  const router = useRouter();
  const [busyPaymentId, setBusyPaymentId] = useState<string | null>(null);
  const [refundTargetId, setRefundTargetId] = useState<string | null>(null);
  const [refundReason, setRefundReason] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function handleConfirm(paymentId: string) {
    setError(null);
    setBusyPaymentId(paymentId);
    try {
      const result = await confirmPaymentAction(paymentId);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      router.refresh();
    } catch {
      setError("Network error. Check your connection and try again.");
    } finally {
      setBusyPaymentId(null);
    }
  }

  async function handleMarkFailed(paymentId: string) {
    setError(null);
    setBusyPaymentId(paymentId);
    try {
      const result = await markPaymentFailedAction(paymentId);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      router.refresh();
    } catch {
      setError("Network error. Check your connection and try again.");
    } finally {
      setBusyPaymentId(null);
    }
  }

  async function handleConfirmRefund() {
    if (!refundTargetId) return;
    if (!refundReason.trim()) {
      setError("Enter a reason before marking a payment refunded.");
      return;
    }

    setError(null);
    setBusyPaymentId(refundTargetId);
    try {
      const result = await refundPaymentAction({
        paymentId: refundTargetId,
        reason: refundReason.trim(),
      });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setRefundTargetId(null);
      setRefundReason("");
      router.refresh();
    } catch {
      setError("Network error. Check your connection and try again.");
    } finally {
      setBusyPaymentId(null);
    }
  }

  return (
    <div className="space-y-4">
      {error ? <StatusBanner tone="validation-error" message={error} /> : null}

      {payments.length === 0 ? (
        <p className="text-sm text-slate-600">No payments recorded yet.</p>
      ) : (
        <ul className="space-y-3">
          {payments.map((payment) => {
            const isBusy = busyPaymentId === payment.id;
            const isRefundingThis = refundTargetId === payment.id;

            return (
              <li
                key={payment.id}
                className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-base font-semibold text-slate-900">
                      {formatMoney(payment.amount, currencyCode)}
                    </p>
                    <p className="text-xs font-medium text-slate-600">
                      {payment.method.replace("_", " ")}
                      {payment.reference ? ` · Ref: ${payment.reference}` : ""}
                    </p>
                  </div>
                  <StatusBadge status={payment.status} />
                </div>

                {payment.refundReason ? (
                  <p className="text-sm text-purple-900">Refund reason: {payment.refundReason}</p>
                ) : null}

                {payment.status === "PENDING" ? (
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <Button
                      variant="primary"
                      onClick={() => handleConfirm(payment.id)}
                      disabled={isBusy}
                      fullWidth
                    >
                      {isBusy ? "Updating..." : "Confirm receipt"}
                    </Button>
                    <Button
                      variant="secondary"
                      onClick={() => handleMarkFailed(payment.id)}
                      disabled={isBusy}
                      fullWidth
                    >
                      Mark failed
                    </Button>
                  </div>
                ) : null}

                {payment.status === "CONFIRMED" && !isRefundingThis ? (
                  <Button
                    variant="secondary"
                    onClick={() => {
                      setError(null);
                      setRefundTargetId(payment.id);
                      setRefundReason("");
                    }}
                    disabled={isBusy}
                    fullWidth
                  >
                    Mark refunded
                  </Button>
                ) : null}

                {isRefundingThis ? (
                  <div className="space-y-3 rounded-lg border border-slate-300 bg-white p-3">
                    <FormField
                      id={`refund-reason-${payment.id}`}
                      name="refundReason"
                      type="text"
                      label="Refund reason (required)"
                      placeholder="e.g. Entered on wrong student"
                      value={refundReason}
                      onChange={(event) => setRefundReason(event.target.value)}
                      disabled={isBusy}
                    />
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <Button
                        variant="danger"
                        onClick={handleConfirmRefund}
                        disabled={isBusy}
                        fullWidth
                      >
                        {isBusy ? "Saving..." : "Confirm refund"}
                      </Button>
                      <Button
                        variant="secondary"
                        onClick={() => {
                          setRefundTargetId(null);
                          setRefundReason("");
                        }}
                        disabled={isBusy}
                        fullWidth
                      >
                        Cancel
                      </Button>
                    </div>
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
