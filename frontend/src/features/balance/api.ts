import type { BalanceMutationResultDto } from "@cafeteria/contracts";
import { apiRequest, toSafeUiErrorMessage } from "@/lib/api-client";

export type BalanceActionResult =
  | {
      ok: true;
      transactionId: string;
      studentId: string;
      newBalance: string;
      currencyCode: string;
    }
  | { ok: false; error: string };

export async function addBalanceApi(input: {
  studentId: string;
  amount: string;
  description?: string;
}): Promise<BalanceActionResult> {
  try {
    const result = await apiRequest<BalanceMutationResultDto>("/api/balance/credit", {
      method: "POST",
      body: input,
    });
    return {
      ok: true,
      transactionId: result.transaction.id,
      studentId: result.transaction.studentId,
      newBalance: result.newBalance,
      currencyCode: result.currencyCode,
    };
  } catch (error) {
    return {
      ok: false,
      error: toSafeUiErrorMessage(error, "Unable to add balance right now. Please try again."),
    };
  }
}

export async function deductBalanceApi(input: {
  studentId: string;
  amount: string;
  description?: string;
}): Promise<BalanceActionResult> {
  try {
    const result = await apiRequest<BalanceMutationResultDto>("/api/balance/debit", {
      method: "POST",
      body: input,
    });
    return {
      ok: true,
      transactionId: result.transaction.id,
      studentId: result.transaction.studentId,
      newBalance: result.newBalance,
      currencyCode: result.currencyCode,
    };
  } catch (error) {
    return {
      ok: false,
      error: toSafeUiErrorMessage(error, "Unable to deduct balance right now. Please try again."),
    };
  }
}

export async function adjustTransactionApi(input: {
  transactionId: string;
  reason: string;
}): Promise<BalanceActionResult> {
  try {
    const result = await apiRequest<BalanceMutationResultDto>("/api/balance/adjust", {
      method: "POST",
      body: input,
    });
    return {
      ok: true,
      transactionId: result.transaction.id,
      studentId: result.transaction.studentId,
      newBalance: result.newBalance,
      currencyCode: result.currencyCode,
    };
  } catch (error) {
    return {
      ok: false,
      error: toSafeUiErrorMessage(
        error,
        "Unable to record adjustment right now. Please try again.",
      ),
    };
  }
}
