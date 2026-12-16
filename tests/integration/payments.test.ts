import "dotenv/config";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { seedTwoCafeteriasFixture } from "./fixtures/two-cafeterias";
import {
  cancelContract,
  createDraftContract,
  getContractDetail,
} from "@/features/contracts/service";
import {
  confirmPayment,
  markPaymentFailed,
  recordPayment,
  refundPayment,
} from "@/features/payments/service";
import { requireAuth } from "@/lib/auth-guard";
import { createDatabaseHandle, type DatabaseHandle } from "@/lib/db";
import { getTestDatabaseUrl } from "@/lib/env";
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from "@/lib/errors";

describe("Payment management service (PostgreSQL integration)", () => {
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

  it("supports pending, partial, exact Decimal installments, failed, and refunded payments", async () => {
    const ownerCtx = await requireAuth(handle.client, fixture.ownerA.token);

    // 1. Record pending payment (moneyReceived = false)
    const pending = await recordPayment(handle.client, ownerCtx, {
      contractId: fixture.contractA.id,
      amount: "499.99",
      method: "BANK_TRANSFER",
      reference: "TX-100",
      moneyReceived: false,
    });
    expect(pending.status).toBe("PENDING");
    expect(pending.paidAt).toBeNull();

    let detail = await getContractDetail(handle.client, ownerCtx, fixture.contractA.id);
    expect(detail.confirmedTotal).toBe("0.00");
    expect(detail.pendingTotal).toBe("499.99");
    expect(detail.isFullyPaid).toBe(false);

    // 2. Confirm pending payment explicitly
    const confirmed1 = await confirmPayment(handle.client, ownerCtx, pending.id);
    expect(confirmed1.status).toBe("CONFIRMED");
    expect(confirmed1.paidAt).not.toBeNull();

    // 3. Record second exact-remainder installment with moneyReceived = true
    const confirmed2 = await recordPayment(handle.client, ownerCtx, {
      contractId: fixture.contractA.id,
      amount: "1000.01",
      method: "CASH",
      moneyReceived: true,
    });
    expect(confirmed2.status).toBe("CONFIRMED");

    detail = await getContractDetail(handle.client, ownerCtx, fixture.contractA.id);
    expect(detail.confirmedTotal).toBe("1500.00");
    expect(detail.remainingBalance).toBe("0.00");
    expect(detail.isFullyPaid).toBe(true);

    // 4. Refund one confirmed payment (IMPL-06)
    await expect(
      refundPayment(handle.client, ownerCtx, { paymentId: confirmed2.id, reason: "   " }),
    ).rejects.toBeInstanceOf(ValidationError);

    const refunded = await refundPayment(handle.client, ownerCtx, {
      paymentId: confirmed2.id,
      reason: "Mistaken duplicate entry",
    });
    expect(refunded.status).toBe("REFUNDED");
    expect(refunded.refundReason).toBe("Mistaken duplicate entry");

    detail = await getContractDetail(handle.client, ownerCtx, fixture.contractA.id);
    expect(detail.confirmedTotal).toBe("499.99");
    expect(detail.isFullyPaid).toBe(false);
    expect(detail.payments).toHaveLength(2);

    // 5. Pending payment marked FAILED does not count and frees balance
    const pendingFail = await recordPayment(handle.client, ownerCtx, {
      contractId: fixture.contractA.id,
      amount: "500.00",
      method: "MOBILE_MONEY",
      moneyReceived: false,
    });
    const failed = await markPaymentFailed(handle.client, ownerCtx, pendingFail.id);
    expect(failed.status).toBe("FAILED");

    const replacement = await recordPayment(handle.client, ownerCtx, {
      contractId: fixture.contractA.id,
      amount: "1000.01",
      method: "CASH",
      moneyReceived: true,
    });
    expect(replacement.status).toBe("CONFIRMED");
  });

  it("rejects zero, negative, over-balance payments, and payments on CANCELLED contracts", async () => {
    const ownerCtx = await requireAuth(handle.client, fixture.ownerA.token);

    for (const badAmount of ["0", "0.00", "-50.00", "1500.01", "10.123"]) {
      await expect(
        recordPayment(handle.client, ownerCtx, {
          contractId: fixture.contractA.id,
          amount: badAmount,
          method: "CASH",
          moneyReceived: true,
        }),
      ).rejects.toBeInstanceOf(ValidationError);
    }

    // DRAFT accepts payment (IMPL-10), CANCELLED does not
    const draft = await createDraftContract(handle.client, ownerCtx, {
      studentId: fixture.studentA.id,
      startDate: "2027-05-01",
      endDate: "2027-05-31",
      totalAmount: "1000.00",
      mealTypeIds: [2],
    });
    const draftPayment = await recordPayment(handle.client, ownerCtx, {
      contractId: draft.id,
      amount: "250.00",
      method: "CASH",
      moneyReceived: false,
    });
    expect(draftPayment.status).toBe("PENDING");

    await cancelContract(handle.client, ownerCtx, draft.id);
    await expect(
      recordPayment(handle.client, ownerCtx, {
        contractId: draft.id,
        amount: "100.00",
        method: "CASH",
        moneyReceived: true,
      }),
    ).rejects.toBeInstanceOf(ConflictError);
  });

  it("locks the contract row so two simultaneous payments cannot overpay", async () => {
    const ownerCtx = await requireAuth(handle.client, fixture.ownerA.token);

    const results = await Promise.allSettled([
      recordPayment(handle.client, ownerCtx, {
        contractId: fixture.contractA.id,
        amount: "1000.00",
        method: "CASH",
        moneyReceived: true,
      }),
      recordPayment(handle.client, ownerCtx, {
        contractId: fixture.contractA.id,
        amount: "1000.00",
        method: "CASH",
        moneyReceived: true,
      }),
    ]);

    const fulfilled = results.filter((r) => r.status === "fulfilled");
    const rejected = results.filter((r) => r.status === "rejected");

    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);
    expect((rejected[0] as PromiseRejectedResult).reason).toBeInstanceOf(ValidationError);

    const detail = await getContractDetail(handle.client, ownerCtx, fixture.contractA.id);
    expect(detail.confirmedTotal).toBe("1000.00");
  });

  it("forbids STAFF and isolates payments across cafeterias (IMPL-01, AT-12)", async () => {
    const staffCtx = await requireAuth(handle.client, fixture.staffA.token);
    const ownerACtx = await requireAuth(handle.client, fixture.ownerA.token);

    await expect(
      recordPayment(handle.client, staffCtx, {
        contractId: fixture.contractA.id,
        amount: "500.00",
        method: "CASH",
        moneyReceived: true,
      }),
    ).rejects.toBeInstanceOf(ForbiddenError);

    await expect(
      recordPayment(handle.client, ownerACtx, {
        contractId: fixture.contractB.id,
        amount: "500.00",
        method: "CASH",
        moneyReceived: true,
      }),
    ).rejects.toBeInstanceOf(NotFoundError);
  });
});
