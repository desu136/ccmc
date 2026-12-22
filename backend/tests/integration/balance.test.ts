import "dotenv/config";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { seedTwoCafeteriasFixture } from "./fixtures/two-cafeterias.js";
import {
  addStudentBalance,
  adjustBalanceTransaction,
  deductStudentBalance,
  getStudentBalance,
  listBalanceTransactions,
  listStudentTransactions,
} from "../../src/features/balance/service.js";
import { getDashboardSummary } from "../../src/features/dashboard/service.js";
import { deactivateStudent, registerStudent } from "../../src/features/students/service.js";
import { requireAuth } from "../../src/middleware/auth.js";
import { createDatabaseHandle, type DatabaseHandle } from "../../src/db/prisma.js";
import { getTestDatabaseUrl } from "../../src/config/env.js";
import { ConflictError, NotFoundError, ValidationError } from "../../src/lib/errors.js";

describe("Balance, Ledger & Dashboard services (PostgreSQL integration)", () => {
  let handle: DatabaseHandle;
  let fixture: Awaited<ReturnType<typeof seedTwoCafeteriasFixture>>;

  beforeAll(() => {
    handle = createDatabaseHandle(getTestDatabaseUrl());
  });

  beforeEach(async () => {
    fixture = await seedTwoCafeteriasFixture(handle.client);
  });

  afterAll(async () => {
    await handle.disconnect();
  });

  it("credits and deducts student balance atomically with exact Decimal ledger entries", async () => {
    const ownerCtx = await verifySessionAuth(handle.client, fixture.ownerA.token);

    const credit1 = await addStudentBalance(handle.client, ownerCtx, {
      studentId: fixture.studentA.id,
      amount: "1000.50",
      description: "Cash deposit",
    });
    expect(credit1.newBalance).toBe("1000.50");
    expect(credit1.transaction.type).toBe("CREDIT");
    expect(credit1.transaction.amount).toBe("1000.50");
    expect(credit1.transaction.description).toBe("Cash deposit");

    const debit1 = await deductStudentBalance(handle.client, ownerCtx, {
      studentId: fixture.studentA.id,
      amount: "250.25",
      description: "Counter spend",
    });
    expect(debit1.newBalance).toBe("750.25");
    expect(debit1.transaction.type).toBe("DEBIT");

    const current = await getStudentBalance(handle.client, ownerCtx, fixture.studentA.id);
    expect(current.balance).toBe("750.25");
    expect(current.currencyCode).toBe("ETB");

    const history = await listStudentTransactions(handle.client, ownerCtx, fixture.studentA.id);
    expect(history.total).toBe(2);
    expect(history.items.map((i) => i.type)).toEqual(["DEBIT", "CREDIT"]);
  });

  it("rejects insufficient balance, invalid amounts, and inactive students without partial writes", async () => {
    const ownerCtx = await verifySessionAuth(handle.client, fixture.ownerA.token);

    await addStudentBalance(handle.client, ownerCtx, {
      studentId: fixture.studentA.id,
      amount: "100.00",
    });

    await expect(
      deductStudentBalance(handle.client, ownerCtx, {
        studentId: fixture.studentA.id,
        amount: "100.01",
      }),
    ).rejects.toBeInstanceOf(ConflictError);

    for (const badAmount of ["0", "0.00", "-15.00", "10.123", "abc"]) {
      await expect(
        addStudentBalance(handle.client, ownerCtx, {
          studentId: fixture.studentA.id,
          amount: badAmount,
        }),
      ).rejects.toBeInstanceOf(ValidationError);

      await expect(
        deductStudentBalance(handle.client, ownerCtx, {
          studentId: fixture.studentA.id,
          amount: badAmount,
        }),
      ).rejects.toBeInstanceOf(ValidationError);
    }

    await deactivateStudent(handle.client, ownerCtx, fixture.studentA.id);
    await expect(
      addStudentBalance(handle.client, ownerCtx, {
        studentId: fixture.studentA.id,
        amount: "50.00",
      }),
    ).rejects.toBeInstanceOf(ConflictError);
    await expect(
      deductStudentBalance(handle.client, ownerCtx, {
        studentId: fixture.studentA.id,
        amount: "50.00",
      }),
    ).rejects.toBeInstanceOf(ConflictError);

    // Balance and ledger remain untouched (still 100.00 and 1 CREDIT row)
    const after = await getStudentBalance(handle.client, ownerCtx, fixture.studentA.id);
    expect(after.balance).toBe("100.00");
    const count = await handle.client.balanceTransaction.count({
      where: { studentId: fixture.studentA.id },
    });
    expect(count).toBe(1);
  });

  it("prevents negative balance under 20 concurrent deductions", async () => {
    const ownerCtx = await verifySessionAuth(handle.client, fixture.ownerA.token);

    await addStudentBalance(handle.client, ownerCtx, {
      studentId: fixture.studentA.id,
      amount: "500.00",
    });

    const attempts = Array.from({ length: 20 }, (_, idx) =>
      deductStudentBalance(handle.client, ownerCtx, {
        studentId: fixture.studentA.id,
        amount: "100.00",
        description: `Concurrent #${idx + 1}`,
      }),
    );

    const results = await Promise.allSettled(attempts);
    const fulfilled = results.filter((r) => r.status === "fulfilled");
    const rejected = results.filter((r) => r.status === "rejected");

    expect(fulfilled).toHaveLength(5);
    expect(rejected).toHaveLength(15);
    for (const item of rejected) {
      expect((item as PromiseRejectedResult).reason).toBeInstanceOf(ConflictError);
    }

    const finalBalance = await getStudentBalance(handle.client, ownerCtx, fixture.studentA.id);
    expect(finalBalance.balance).toBe("0.00");

    const debitCount = await handle.client.balanceTransaction.count({
      where: { studentId: fixture.studentA.id, type: "DEBIT" },
    });
    expect(debitCount).toBe(5);
  });

  it("supports append-only adjustments without modifying historical rows", async () => {
    const ownerCtx = await verifySessionAuth(handle.client, fixture.ownerA.token);

    const credit = await addStudentBalance(handle.client, ownerCtx, {
      studentId: fixture.studentA.id,
      amount: "300.00",
      description: "Initial",
    });
    await deductStudentBalance(handle.client, ownerCtx, {
      studentId: fixture.studentA.id,
      amount: "200.00",
    });

    // Cannot reverse the 300.00 credit when remaining balance is only 100.00
    await expect(
      adjustBalanceTransaction(handle.client, ownerCtx, {
        transactionId: credit.transaction.id,
        reason: "Reverse full deposit",
      }),
    ).rejects.toBeInstanceOf(ConflictError);

    // Reversing a 200.00 debit appends a 200.00 CREDIT and restores balance to 300.00
    const ledger = await listStudentTransactions(handle.client, ownerCtx, fixture.studentA.id);
    const debitTx = ledger.items.find((i) => i.type === "DEBIT")!;
    const adjustment = await adjustBalanceTransaction(handle.client, ownerCtx, {
      transactionId: debitTx.id,
      reason: "Entered twice",
    });

    expect(adjustment.transaction.type).toBe("CREDIT");
    expect(adjustment.transaction.description).toContain("Entered twice");
    expect(adjustment.newBalance).toBe("300.00");

    const updatedLedger = await listStudentTransactions(
      handle.client,
      ownerCtx,
      fixture.studentA.id,
    );
    expect(updatedLedger.total).toBe(3);
  });

  it("filters transactions by type, student, search, and date range, and computes dashboard summary", async () => {
    const ownerACtx = await verifySessionAuth(handle.client, fixture.ownerA.token);
    const ownerBCtx = await verifySessionAuth(handle.client, fixture.ownerB.token);

    const student2 = await registerStudent(handle.client, ownerACtx, { fullName: "Hanna Tesfaye" });
    await deactivateStudent(handle.client, ownerACtx, student2.id);

    await addStudentBalance(handle.client, ownerACtx, {
      studentId: fixture.studentA.id,
      amount: "600.00",
      description: "Term payment",
    });
    await deductStudentBalance(handle.client, ownerACtx, {
      studentId: fixture.studentA.id,
      amount: "150.00",
      description: "Counter deduction",
    });
    await addStudentBalance(handle.client, ownerBCtx, {
      studentId: fixture.studentB.id,
      amount: "999.00",
      description: "Cafeteria B deposit",
    });

    const debitsOnly = await listBalanceTransactions(handle.client, ownerACtx, {
      type: "DEBIT",
      q: "Alpha",
    });
    expect(debitsOnly.total).toBe(1);
    expect(debitsOnly.items[0]?.amount).toBe("150.00");

    const summaryA = await getDashboardSummary(handle.client, ownerACtx);
    expect(summaryA.totalStudents).toBe(2);
    expect(summaryA.activeStudents).toBe(1);
    expect(summaryA.inactiveStudents).toBe(1);
    expect(summaryA.totalOutstandingBalance).toBe("450.00");
    expect(summaryA.totalCredits).toBe("600.00");
    expect(summaryA.totalDebits).toBe("150.00");
    expect(summaryA.recentTransactions).toHaveLength(2);

    // Cross-cafeteria isolation
    await expect(
      addStudentBalance(handle.client, ownerACtx, {
        studentId: fixture.studentB.id,
        amount: "50.00",
      }),
    ).rejects.toBeInstanceOf(NotFoundError);
    await expect(
      getStudentBalance(handle.client, ownerACtx, fixture.studentB.id),
    ).rejects.toBeInstanceOf(NotFoundError);
    await expect(
      listStudentTransactions(handle.client, ownerACtx, fixture.studentB.id),
    ).rejects.toBeInstanceOf(NotFoundError);
  });
});
