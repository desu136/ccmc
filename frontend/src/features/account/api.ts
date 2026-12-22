import type { ChangePasswordResponse, OwnerProfileDto } from "@cafeteria/contracts";
import { apiRequest, toSafeUiErrorMessage } from "@/lib/api-client";

export type AccountActionResult =
  | { ok: true; message: string }
  | { ok: false; error: string };

export async function updateProfileApi(input: {
  fullName: string;
  email: string;
  phone?: string;
}): Promise<AccountActionResult> {
  try {
    await apiRequest<OwnerProfileDto>("/api/account/profile", {
      method: "PATCH",
      body: input,
    });
    return { ok: true, message: "Profile updated successfully." };
  } catch (error) {
    return {
      ok: false,
      error: toSafeUiErrorMessage(error, "Unable to update profile right now. Please try again."),
    };
  }
}

export async function changePasswordApi(input: {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}): Promise<AccountActionResult> {
  try {
    const result = await apiRequest<ChangePasswordResponse>("/api/account/password", {
      method: "POST",
      body: input,
    });
    const suffix =
      result.revokedOtherSessions > 0
        ? ` Signed out ${result.revokedOtherSessions} other active ${result.revokedOtherSessions === 1 ? "session" : "sessions"}.`
        : "";
    return { ok: true, message: `Password updated successfully.${suffix}` };
  } catch (error) {
    return {
      ok: false,
      error: toSafeUiErrorMessage(error, "Unable to change password right now. Please try again."),
    };
  }
}
