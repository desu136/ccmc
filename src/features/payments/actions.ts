"use server";

import { revalidatePath } from "next/cache";
import type { PaymentMethod } from "@/generated/prisma/client";
import {
  confirmPayment,
  markPaymentFailed,
  recordPayment,
  refundPayment,
} from "@/features/payments/service";
import { requireApiSession } from "@/lib/auth-guard";
import { getDb } from "@/lib/db";
import { AppError } from "@/lib/errors";

export type PaymentActionResult =
  { ok: true; paymentId: string; contractId: string } | { ok: false; error: string };

function toSafeActionError(error: unknown, fallback: string): PaymentActionResult {
  if (error instanceof AppError) {
    return { ok: false, error: error.message };
  }
  return { ok: false, error: fallback };
}

export async function recordPaymentAction(input: {
  contractId: string;
  amount: string;
  method: PaymentMethod;
  reference?: string;
  moneyReceived?: boolean;
}): Promise<PaymentActionResult> {
  try {
    const ctx = await requireApiSession("payments:write");
    const payment = await recordPayment(getDb(), ctx, input);
    revalidatePath(`/contracts/${payment.contractId}`);
    revalidatePath("/contracts");
    return { ok: true, paymentId: payment.id, contractId: payment.contractId };
  } catch (error) {
    return toSafeActionError(error, "Unable to record payment. Please try again.");
  }
}

export async function confirmPaymentAction(paymentId: string): Promise<PaymentActionResult> {
  try {
    const ctx = await requireApiSession("payments:write");
    const payment = await confirmPayment(getDb(), ctx, paymentId);
    revalidatePath(`/contracts/${payment.contractId}`);
    revalidatePath("/contracts");
    return { ok: true, paymentId: payment.id, contractId: payment.contractId };
  } catch (error) {
    return toSafeActionError(error, "Unable to confirm payment. Please try again.");
  }
}

export async function markPaymentFailedAction(paymentId: string): Promise<PaymentActionResult> {
  try {
    const ctx = await requireApiSession("payments:write");
    const payment = await markPaymentFailed(getDb(), ctx, paymentId);
    revalidatePath(`/contracts/${payment.contractId}`);
    revalidatePath("/contracts");
    return { ok: true, paymentId: payment.id, contractId: payment.contractId };
  } catch (error) {
    return toSafeActionError(error, "Unable to update payment. Please try again.");
  }
}

export async function refundPaymentAction(input: {
  paymentId: string;
  reason: string;
}): Promise<PaymentActionResult> {
  try {
    const ctx = await requireApiSession("payments:refund");
    const payment = await refundPayment(getDb(), ctx, input);
    revalidatePath(`/contracts/${payment.contractId}`);
    revalidatePath("/contracts");
    return { ok: true, paymentId: payment.id, contractId: payment.contractId };
  } catch (error) {
    return toSafeActionError(error, "Unable to refund payment. Please try again.");
  }
}
