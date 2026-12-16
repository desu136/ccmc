"use server";

import { revalidatePath } from "next/cache";
import {
  createStaffAccount,
  deactivateStaffAccount,
  reactivateStaffAccount,
} from "@/features/staff/service";
import { requireApiSession } from "@/lib/auth-guard";
import { getDb } from "@/lib/db";
import { AppError } from "@/lib/errors";

export type StaffActionResult = { ok: true; userId: string } | { ok: false; error: string };

function toSafeActionError(error: unknown, fallback: string): StaffActionResult {
  if (error instanceof AppError) {
    return { ok: false, error: error.message };
  }
  return { ok: false, error: fallback };
}

export async function createStaffAction(input: {
  fullName: string;
  email: string;
  password: string;
}): Promise<StaffActionResult> {
  try {
    const ctx = await requireApiSession("staff:manage");
    const created = await createStaffAccount(getDb(), ctx, input);
    revalidatePath("/staff");
    return { ok: true, userId: created.userId };
  } catch (error) {
    return toSafeActionError(error, "Unable to create staff account. Please try again.");
  }
}

export async function deactivateStaffAction(targetUserId: string): Promise<StaffActionResult> {
  try {
    const ctx = await requireApiSession("staff:manage");
    const updated = await deactivateStaffAccount(getDb(), ctx, targetUserId);
    revalidatePath("/staff");
    return { ok: true, userId: updated.userId };
  } catch (error) {
    return toSafeActionError(error, "Unable to deactivate staff account. Please try again.");
  }
}

export async function reactivateStaffAction(targetUserId: string): Promise<StaffActionResult> {
  try {
    const ctx = await requireApiSession("staff:manage");
    const updated = await reactivateStaffAccount(getDb(), ctx, targetUserId);
    revalidatePath("/staff");
    return { ok: true, userId: updated.userId };
  } catch (error) {
    return toSafeActionError(error, "Unable to reactivate staff account. Please try again.");
  }
}
