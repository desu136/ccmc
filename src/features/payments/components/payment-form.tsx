"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { StatusBanner } from "@/components/ui/feedback-states";
import { FormField } from "@/components/ui/form-field";
import type { PaymentMethod } from "@/generated/prisma/client";
import { recordPaymentAction } from "@/features/payments/actions";

export interface PaymentFormProps {
  contractId: string;
  currencyCode: string;
  suggestedAmount: string;
}

const PAYMENT_METHODS: Array<{ value: PaymentMethod; label: string }> = [
  { value: "CASH", label: "Cash" },
  { value: "BANK_TRANSFER", label: "Bank transfer" },
  { value: "MOBILE_MONEY", label: "Mobile money" },
  { value: "OTHER", label: "Other" },
];

export function PaymentForm({ contractId, currencyCode, suggestedAmount }: PaymentFormProps) {
  const router = useRouter();
  const [amount, setAmount] = useState(suggestedAmount !== "0.00" ? suggestedAmount : "");
  const [method, setMethod] = useState<PaymentMethod>("CASH");
  const [reference, setReference] = useState("");
  const [moneyReceived, setMoneyReceived] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSuccess(null);

    if (!amount.trim()) {
      setError("Payment amount is required.");
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await recordPaymentAction({
        contractId,
        amount,
        method,
        reference,
        moneyReceived,
      });

      if (!result.ok) {
        setError(result.error);
        return;
      }

      setAmount("");
      setReference("");
      setMoneyReceived(false);
      setSuccess(
        moneyReceived ? "Payment recorded and confirmed." : "Payment recorded as pending.",
      );
      router.refresh();
    } catch {
      setError("Network error. Check your connection and try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      {error ? <StatusBanner tone="validation-error" message={error} /> : null}
      {success ? <StatusBanner tone="success" message={success} /> : null}

      <FormField
        id="payment-amount"
        name="amount"
        type="text"
        inputMode="decimal"
        label={`Amount (${currencyCode})`}
        required
        placeholder="e.g. 500.00"
        value={amount}
        onChange={(event) => setAmount(event.target.value)}
        disabled={isSubmitting}
      />

      <div className="space-y-1.5">
        <label htmlFor="payment-method" className="block text-base font-medium text-slate-900">
          Payment method
        </label>
        <select
          id="payment-method"
          name="method"
          value={method}
          onChange={(event) => setMethod(event.target.value as PaymentMethod)}
          disabled={isSubmitting}
          className="block min-h-12 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-base text-slate-900 shadow-sm focus-visible:outline-2 focus-visible:outline-slate-900"
        >
          {PAYMENT_METHODS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      <FormField
        id="payment-reference"
        name="reference"
        type="text"
        label="Reference (optional)"
        maxLength={160}
        placeholder="Receipt or transfer reference"
        value={reference}
        onChange={(event) => setReference(event.target.value)}
        disabled={isSubmitting}
      />

      <label className="flex min-h-12 cursor-pointer items-center gap-3 rounded-lg border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-base font-medium text-slate-900">
        <input
          type="checkbox"
          checked={moneyReceived}
          onChange={(event) => setMoneyReceived(event.target.checked)}
          disabled={isSubmitting}
          className="h-5 w-5 accent-slate-900"
        />
        <span>Money received (confirm payment now)</span>
      </label>

      <Button type="submit" disabled={isSubmitting} fullWidth>
        {isSubmitting ? "Saving payment..." : "Record payment"}
      </Button>
    </form>
  );
}
