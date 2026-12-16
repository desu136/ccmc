"use server";

import { revalidatePath } from "next/cache";
import {
  activateContract,
  cancelContract,
  createDraftContract,
  editDraftContract,
  suspendContract,
} from "@/features/contracts/service";
import { requireApiSession } from "@/lib/auth-guard";
import { getDb } from "@/lib/db";
import { AppError } from "@/lib/errors";

export type ContractActionResult = { ok: true; contractId: string } | { ok: false; error: string };

function toSafeActionError(error: unknown, fallback: string): ContractActionResult {
  if (error instanceof AppError) {
    return { ok: false, error: error.message };
  }
  return { ok: false, error: fallback };
}

export async function createDraftContractAction(input: {
  studentId: string;
  startDate: string;
  endDate: string;
  totalAmount: string;
  mealTypeIds: number[];
}): Promise<ContractActionResult> {
  try {
    const ctx = await requireApiSession("contracts:write");
    const created = await createDraftContract(getDb(), ctx, input);
    revalidatePath("/contracts");
    revalidatePath(`/students/${created.studentId}`);
    return { ok: true, contractId: created.id };
  } catch (error) {
    return toSafeActionError(error, "Unable to create contract. Please try again.");
  }
}

export async function editDraftContractAction(
  contractId: string,
  input: {
    startDate: string;
    endDate: string;
    totalAmount: string;
    mealTypeIds: number[];
  },
): Promise<ContractActionResult> {
  try {
    const ctx = await requireApiSession("contracts:write");
    const updated = await editDraftContract(getDb(), ctx, contractId, input);
    revalidatePath("/contracts");
    revalidatePath(`/contracts/${contractId}`);
    revalidatePath(`/students/${updated.studentId}`);
    return { ok: true, contractId: updated.id };
  } catch (error) {
    return toSafeActionError(error, "Unable to update contract. Please try again.");
  }
}

export async function activateContractAction(contractId: string): Promise<ContractActionResult> {
  try {
    const ctx = await requireApiSession("contracts:write");
    const updated = await activateContract(getDb(), ctx, contractId);
    revalidatePath("/contracts");
    revalidatePath(`/contracts/${contractId}`);
    revalidatePath(`/students/${updated.studentId}`);
    return { ok: true, contractId: updated.id };
  } catch (error) {
    return toSafeActionError(error, "Unable to activate contract. Please try again.");
  }
}

export async function suspendContractAction(contractId: string): Promise<ContractActionResult> {
  try {
    const ctx = await requireApiSession("contracts:write");
    const updated = await suspendContract(getDb(), ctx, contractId);
    revalidatePath("/contracts");
    revalidatePath(`/contracts/${contractId}`);
    revalidatePath(`/students/${updated.studentId}`);
    return { ok: true, contractId: updated.id };
  } catch (error) {
    return toSafeActionError(error, "Unable to suspend contract. Please try again.");
  }
}

export async function cancelContractAction(contractId: string): Promise<ContractActionResult> {
  try {
    const ctx = await requireApiSession("contracts:write");
    const updated = await cancelContract(getDb(), ctx, contractId);
    revalidatePath("/contracts");
    revalidatePath(`/contracts/${contractId}`);
    revalidatePath(`/students/${updated.studentId}`);
    return { ok: true, contractId: updated.id };
  } catch (error) {
    return toSafeActionError(error, "Unable to cancel contract. Please try again.");
  }
}
