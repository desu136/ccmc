"use server";

import { revalidatePath } from "next/cache";
import { requireApiSession } from "@/lib/auth-guard";
import { getDb } from "@/lib/db";
import { AppError } from "@/lib/errors";
import {
  addStudentBalance,
  adjustBalanceTransaction,
  deductStudentBalance,
} from "@/features/balance/service";

export type BalanceActionResult =
  | {
      ok: true;
      transactionId: string;
      studentId: string;
      newBalance: string;
      currencyCode: string;
    }
  | { ok: false; error: string };

function toSafeActionError(error: unknown, fallback: string): BalanceActionResult {
  if (error instanceof AppError) {
    return { ok: false, error: error.message };
  }
  return { ok: false, error: fallback };
}

export async function addBalanceAction(input: {
  studentId: string;
  amount: string;
  description?: string;
}): Promise<BalanceActionResult> {
  try {
    const ctx = await requireApiSession("balance:credit");
    const result = await addStudentBalance(getDb(), ctx, input);
    revalidatePath("/dashboard");
    revalidatePath("/students");
    revalidatePath(`/students/${result.transaction.studentId}`);
    revalidatePath("/transactions");
    return {
      ok: true,
      transactionId: result.transaction.id,
      studentId: result.transaction.studentId,
      newBalance: result.newBalance,
      currencyCode: result.currencyCode,
    };
  } catch (error) {
    return toSafeActionError(error, "Unable to add balance right now. Please try again.");
  }
}

export async function deductBalanceAction(input: {
  studentId: string;
  amount: string;
  description?: string;
}): Promise<BalanceActionResult> {
  try {
    const ctx = await requireApiSession("balance:debit");
    const result = await deductStudentBalance(getDb(), ctx, input);
    revalidatePath("/dashboard");
    revalidatePath("/students");
    revalidatePath(`/students/${result.transaction.studentId}`);
    revalidatePath("/transactions");
    return {
      ok: true,
      transactionId: result.transaction.id,
      studentId: result.transaction.studentId,
      newBalance: result.newBalance,
      currencyCode: result.currencyCode,
    };
  } catch (error) {
    return toSafeActionError(error, "Unable to deduct balance right now. Please try again.");
  }
}

export async function adjustTransactionAction(input: {
  transactionId: string;
  reason: string;
}): Promise<BalanceActionResult> {
  try {
    const ctx = await requireApiSession("balance:debit");
    const result = await adjustBalanceTransaction(getDb(), ctx, input);
    revalidatePath("/dashboard");
    revalidatePath("/students");
    revalidatePath(`/students/${result.transaction.studentId}`);
    revalidatePath("/transactions");
    return {
      ok: true,
      transactionId: result.transaction.id,
      studentId: result.transaction.studentId,
      newBalance: result.newBalance,
      currencyCode: result.currencyCode,
    };
  } catch (error) {
    return toSafeActionError(error, "Unable to record adjustment right now. Please try again.");
  }
}
