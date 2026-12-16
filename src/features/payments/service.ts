import type {
  ContractStatus,
  PaymentMethod,
  PaymentStatus,
  PrismaClient,
} from "@/generated/prisma/client";
import type { AuthContext } from "@/lib/auth-guard";
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from "@/lib/errors";
import {
  addMoney,
  compareMoney,
  parsePositiveMoney,
  sumMoney,
  toDecimal,
  toMoneyString,
} from "@/lib/money";
import { hasPermission } from "@/lib/permissions";
import {
  paymentIdSchema,
  recordPaymentSchema,
  refundPaymentSchema,
} from "@/features/payments/schema";

export interface PaymentRecordDto {
  id: string;
  contractId: string;
  amount: string;
  method: PaymentMethod;
  status: PaymentStatus;
  reference: string | null;
  paidAt: Date | null;
  createdAt: Date;
  refundedAt: Date | null;
  refundReason: string | null;
}

interface LockedContractRow {
  id: string;
  cafeteria_id: string;
  total_amount: { toFixed(dp?: number): string; toString(): string };
  status: ContractStatus;
}

function toPaymentDto(row: {
  id: string;
  contractId: string;
  amount: { toFixed(dp?: number): string; toString(): string };
  method: PaymentMethod;
  status: PaymentStatus;
  reference: string | null;
  paidAt: Date | null;
  createdAt: Date;
  refundedAt: Date | null;
  refundReason: string | null;
}): PaymentRecordDto {
  return {
    id: row.id,
    contractId: row.contractId,
    amount: toMoneyString(row.amount),
    method: row.method,
    status: row.status,
    reference: row.reference,
    paidAt: row.paidAt,
    createdAt: row.createdAt,
    refundedAt: row.refundedAt,
    refundReason: row.refundReason,
  };
}

/**
 * Acquires a PostgreSQL `FOR UPDATE` row lock on the contract within the
 * authenticated cafeteria so concurrent payment entries/confirmations serialize.
 */
async function lockContractInCafeteria(
  tx: Parameters<Parameters<PrismaClient["$transaction"]>[0]>[0],
  ctx: AuthContext,
  contractId: string,
): Promise<LockedContractRow> {
  const rows = await tx.$queryRaw<LockedContractRow[]>`
    SELECT id, cafeteria_id, total_amount, status
    FROM contracts
    WHERE id = ${contractId}::uuid
      AND cafeteria_id = ${ctx.cafeteria.id}::uuid
    FOR UPDATE
  `;

  const locked = rows[0];
  if (!locked) {
    throw new NotFoundError();
  }
  return locked;
}

/**
 * Records an installment payment against a DRAFT, ACTIVE, or SUSPENDED contract (IMPL-10).
 * Defaults to PENDING unless `moneyReceived` is explicitly true.
 * Locks the contract row to prevent concurrent over-balance entries (FR-PAY-07).
 */
export async function recordPayment(
  client: PrismaClient,
  ctx: AuthContext,
  input: {
    contractId: string;
    amount: string;
    method: PaymentMethod;
    reference?: string;
    moneyReceived?: boolean;
  },
  now: Date = new Date(),
): Promise<PaymentRecordDto> {
  if (!hasPermission(ctx.role, "payments:write")) {
    throw new ForbiddenError();
  }

  const parsed = recordPaymentSchema.safeParse(input);
  if (!parsed.success) {
    throw new ValidationError(parsed.error.issues[0]?.message ?? "Invalid payment details.");
  }

  const { contractId, method, reference, moneyReceived } = parsed.data;
  const entryAmount = parsePositiveMoney(parsed.data.amount);

  return client.$transaction(async (tx) => {
    const contract = await lockContractInCafeteria(tx, ctx, contractId);
    if (contract.status === "CANCELLED") {
      throw new ConflictError("Payments cannot be recorded on a cancelled contract.");
    }

    const existingPayments = await tx.payment.findMany({
      where: {
        contractId: contract.id,
        cafeteriaId: ctx.cafeteria.id,
        status: { in: ["CONFIRMED", "PENDING"] },
      },
      select: { amount: true },
    });

    const committedTotal = sumMoney(existingPayments.map((p) => p.amount));
    const projectedTotal = addMoney(committedTotal, entryAmount);
    const contractTotal = toDecimal(contract.total_amount);

    if (compareMoney(projectedTotal, contractTotal) > 0) {
      const remaining = toMoneyString(contractTotal.minus(committedTotal));
      throw new ValidationError(
        `Payment exceeds remaining contract balance (${remaining} ${ctx.cafeteria.currencyCode}).`,
      );
    }

    const created = await tx.payment.create({
      data: {
        cafeteriaId: ctx.cafeteria.id,
        contractId: contract.id,
        amount: toMoneyString(entryAmount),
        method,
        status: moneyReceived ? "CONFIRMED" : "PENDING",
        reference,
        receivedById: moneyReceived ? ctx.user.id : null,
        paidAt: moneyReceived ? now : null,
        updatedById: ctx.user.id,
      },
    });

    return toPaymentDto(created);
  });
}

/** Confirms receipt of a PENDING payment (FR-PAY-09, BR-17), rechecking contract balance under lock. */
export async function confirmPayment(
  client: PrismaClient,
  ctx: AuthContext,
  paymentId: string,
  now: Date = new Date(),
): Promise<PaymentRecordDto> {
  if (!hasPermission(ctx.role, "payments:write")) {
    throw new ForbiddenError();
  }

  const parsedId = paymentIdSchema.safeParse(paymentId);
  if (!parsedId.success) {
    throw new ValidationError("Invalid payment ID.");
  }

  return client.$transaction(async (tx) => {
    const payment = await tx.payment.findFirst({
      where: { id: parsedId.data, cafeteriaId: ctx.cafeteria.id },
    });
    if (!payment) {
      throw new NotFoundError();
    }

    const contract = await lockContractInCafeteria(tx, ctx, payment.contractId);
    if (contract.status === "CANCELLED") {
      throw new ConflictError("Payments cannot be confirmed on a cancelled contract.");
    }

    if (payment.status !== "PENDING") {
      throw new ConflictError("Only pending payments can be confirmed.");
    }

    const confirmedPayments = await tx.payment.findMany({
      where: {
        contractId: contract.id,
        cafeteriaId: ctx.cafeteria.id,
        status: "CONFIRMED",
      },
      select: { amount: true },
    });

    const confirmedTotal = sumMoney(confirmedPayments.map((p) => p.amount));
    const projectedTotal = addMoney(confirmedTotal, payment.amount);
    const contractTotal = toDecimal(contract.total_amount);

    if (compareMoney(projectedTotal, contractTotal) > 0) {
      throw new ValidationError("Confirming this payment would exceed the contract total.");
    }

    const updated = await tx.payment.update({
      where: { id: payment.id },
      data: {
        status: "CONFIRMED",
        paidAt: now,
        receivedById: ctx.user.id,
        updatedById: ctx.user.id,
      },
    });

    return toPaymentDto(updated);
  });
}

/** Marks a PENDING payment as FAILED (e.g., transfer did not arrive or entry mistake before confirmation). */
export async function markPaymentFailed(
  client: PrismaClient,
  ctx: AuthContext,
  paymentId: string,
): Promise<PaymentRecordDto> {
  if (!hasPermission(ctx.role, "payments:write")) {
    throw new ForbiddenError();
  }

  const parsedId = paymentIdSchema.safeParse(paymentId);
  if (!parsedId.success) {
    throw new ValidationError("Invalid payment ID.");
  }

  return client.$transaction(async (tx) => {
    const payment = await tx.payment.findFirst({
      where: { id: parsedId.data, cafeteriaId: ctx.cafeteria.id },
    });
    if (!payment) {
      throw new NotFoundError();
    }

    await lockContractInCafeteria(tx, ctx, payment.contractId);

    if (payment.status !== "PENDING") {
      throw new ConflictError("Only pending payments can be marked failed.");
    }

    const updated = await tx.payment.update({
      where: { id: payment.id },
      data: {
        status: "FAILED",
        updatedById: ctx.user.id,
      },
    });

    return toPaymentDto(updated);
  });
}

/**
 * Marks a CONFIRMED payment as REFUNDED with a required reason (IMPL-06, OWNER-only).
 * Retains the record, excludes it from confirmed totals, and does not alter served meals.
 */
export async function refundPayment(
  client: PrismaClient,
  ctx: AuthContext,
  input: { paymentId: string; reason: string },
  now: Date = new Date(),
): Promise<PaymentRecordDto> {
  if (!hasPermission(ctx.role, "payments:refund")) {
    throw new ForbiddenError();
  }

  const parsed = refundPaymentSchema.safeParse(input);
  if (!parsed.success) {
    throw new ValidationError(parsed.error.issues[0]?.message ?? "Refund reason is required.");
  }

  return client.$transaction(async (tx) => {
    const payment = await tx.payment.findFirst({
      where: { id: parsed.data.paymentId, cafeteriaId: ctx.cafeteria.id },
    });
    if (!payment) {
      throw new NotFoundError();
    }

    await lockContractInCafeteria(tx, ctx, payment.contractId);

    if (payment.status !== "CONFIRMED") {
      throw new ConflictError("Only confirmed payments can be marked refunded.");
    }

    const updated = await tx.payment.update({
      where: { id: payment.id },
      data: {
        status: "REFUNDED",
        refundedAt: now,
        refundedById: ctx.user.id,
        refundReason: parsed.data.reason,
        updatedById: ctx.user.id,
      },
    });

    return toPaymentDto(updated);
  });
}
