import type { PaymentStatus } from "@/generated/prisma/client";
import {
  isMoneyGreaterThanOrEqual,
  subtractMoney,
  sumMoney,
  toDecimal,
  toMoneyString,
  type MoneyInput,
} from "@/lib/money";

export interface PaymentTotals {
  confirmedTotal: string;
  pendingTotal: string;
  remainingBalance: string;
  uncommittedBalance: string;
  isFullyPaid: boolean;
}

/**
 * Derives confirmed total, pending total, remaining balance, uncommitted balance,
 * and full-payment status using exact decimal.js arithmetic (SRS 9.3, BR-06).
 * Only CONFIRMED payments count toward confirmedTotal and isFullyPaid.
 */
export function calculatePaymentTotals(
  contractTotalAmount: MoneyInput,
  payments: ReadonlyArray<{ amount: MoneyInput; status: PaymentStatus }>,
): PaymentTotals {
  const total = toDecimal(contractTotalAmount);
  const confirmed = sumMoney(payments.filter((p) => p.status === "CONFIRMED").map((p) => p.amount));
  const pending = sumMoney(payments.filter((p) => p.status === "PENDING").map((p) => p.amount));

  const rawRemaining = subtractMoney(total, confirmed);
  const remaining = rawRemaining.isNegative() ? toDecimal("0.00") : rawRemaining;

  const committed = confirmed.plus(pending);
  const rawUncommitted = total.minus(committed);
  const uncommitted = rawUncommitted.isNegative() ? toDecimal("0.00") : rawUncommitted;

  return {
    confirmedTotal: toMoneyString(confirmed),
    pendingTotal: toMoneyString(pending),
    remainingBalance: toMoneyString(remaining),
    uncommittedBalance: toMoneyString(uncommitted),
    isFullyPaid: isMoneyGreaterThanOrEqual(confirmed, total),
  };
}
