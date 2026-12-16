import { describe, expect, it } from "vitest";
import { calculatePaymentTotals } from "@/features/payments/calculation";

describe("Payment status calculation (SRS 9.3, Decimal precision)", () => {
  it("sums only CONFIRMED payments and excludes PENDING, FAILED, and REFUNDED", () => {
    const totals = calculatePaymentTotals("1500.00", [
      { amount: "500.00", status: "CONFIRMED" },
      { amount: "499.99", status: "CONFIRMED" },
      { amount: "300.00", status: "PENDING" },
      { amount: "200.00", status: "FAILED" },
      { amount: "500.00", status: "REFUNDED" },
    ]);

    expect(totals).toEqual({
      confirmedTotal: "999.99",
      pendingTotal: "300.00",
      remainingBalance: "500.01",
      uncommittedBalance: "200.01",
      isFullyPaid: false,
    });
  });

  it("handles exact Decimal installments without binary float drift", () => {
    const totals = calculatePaymentTotals("0.30", [
      { amount: "0.10", status: "CONFIRMED" },
      { amount: "0.20", status: "CONFIRMED" },
    ]);

    expect(totals.confirmedTotal).toBe("0.30");
    expect(totals.remainingBalance).toBe("0.00");
    expect(totals.isFullyPaid).toBe(true);
  });
});
