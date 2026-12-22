"use server";

import { revalidatePath } from "next/cache";
import { requireApiSession } from "@/lib/auth-guard";
import { getDb } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { changeOwnerPassword, updateOwnerProfile } from "@/features/account/service";

export type AccountActionResult =
  | { ok: true; message: string }
  | { ok: false; error: string };

function toSafeActionError(error: unknown, fallback: string): AccountActionResult {
  if (error instanceof AppError) {
    return { ok: false, error: error.message };
  }
  return { ok: false, error: fallback };
}

export async function updateProfileAction(input: {
  fullName: string;
  email: string;
  phone?: string;
}): Promise<AccountActionResult> {
  try {
    const ctx = await requireApiSession("account:manage");
    await updateOwnerProfile(getDb(), ctx, input);
    revalidatePath("/profile");
    revalidatePath("/dashboard");
    return { ok: true, message: "Profile updated successfully." };
  } catch (error) {
    return toSafeActionError(error, "Unable to update profile right now. Please try again.");
  }
}

export async function changePasswordAction(input: {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}): Promise<AccountActionResult> {
  try {
    const ctx = await requireApiSession("account:manage");
    const result = await changeOwnerPassword(getDb(), ctx, input);
    const suffix =
      result.revokedOtherSessions > 0
        ? ` Signed out ${result.revokedOtherSessions} other active ${result.revokedOtherSessions === 1 ? "session" : "sessions"}.`
        : "";
    return { ok: true, message: `Password updated successfully.${suffix}` };
  } catch (error) {
    return toSafeActionError(error, "Unable to change password right now. Please try again.");
  }
}
