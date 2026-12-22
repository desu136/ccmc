import { describe, expect, it } from "vitest";
import {
  adjustTransactionSchema,
  balanceOperationSchema,
  transactionFilterSchema,
} from "@/features/balance/schema";

describe("balance schemas", () => {
  const validUuid = "11111111-1111-4111-8111-111111111111";

  it("validates positive amounts with at most two decimal places and optional description", () => {
    const parsed = balanceOperationSchema.parse({
      studentId: validUuid,
      amount: " 250.50 ",
      description: "  Lunch deposit ",
    });
    expect(parsed.amount).toBe("250.50");
    expect(parsed.description).toBe("Lunch deposit");

    const blankDesc = balanceOperationSchema.parse({
      studentId: validUuid,
      amount: "100",
      description: "   ",
    });
    expect(blankDesc.description).toBeNull();
  });

  it("rejects zero, negative, invalid, or excessive amounts", () => {
    for (const badAmount of ["", "0", "0.00", "-25.00", "12.345", "abc", "10000000000.00"]) {
      expect(
        balanceOperationSchema.safeParse({ studentId: validUuid, amount: badAmount }).success,
      ).toBe(false);
    }
  });

  it("requires a reason of at least 3 characters for adjustments", () => {
    expect(
      adjustTransactionSchema.safeParse({ transactionId: validUuid, reason: "ok" }).success,
    ).toBe(false);
    expect(
      adjustTransactionSchema.safeParse({ transactionId: validUuid, reason: "Duplicate entry" })
        .success,
    ).toBe(true);
  });

  it("validates transaction date range filters", () => {
    expect(
      transactionFilterSchema.safeParse({
        type: "DEBIT",
        fromDate: "2026-12-20",
        toDate: "2026-12-10",
      }).success,
    ).toBe(false);

    const valid = transactionFilterSchema.parse({
      type: "CREDIT",
      fromDate: "2026-12-01",
      toDate: "2026-12-21",
      page: "2",
      pageSize: "10",
    });
    expect(valid.type).toBe("CREDIT");
    expect(valid.page).toBe(2);
    expect(valid.pageSize).toBe(10);
  });
});
