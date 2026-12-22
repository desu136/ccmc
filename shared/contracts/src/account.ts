import { z } from "zod";
import type { MembershipRole } from "./enums.js";

const fullNameSchema = z
  .string()
  .trim()
  .min(1, "Full name is required.")
  .max(160, "Full name must be 160 characters or fewer.");

const emailSchema = z
  .string()
  .trim()
  .min(1, "Email is required.")
  .max(255, "Email must be 255 characters or fewer.")
  .email("Enter a valid email address.")
  .transform((value) => value.toLowerCase());

const optionalPhoneSchema = z
  .string()
  .trim()
  .max(32, "Phone number must be 32 characters or fewer.")
  .optional()
  .transform((value) => (value && value.length > 0 ? value : null));

export const updateProfileSchema = z.object({
  fullName: fullNameSchema,
  email: emailSchema,
  phone: optionalPhoneSchema,
});

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Current password is required."),
    newPassword: z
      .string()
      .min(8, "New password must be at least 8 characters.")
      .max(128, "New password must be 128 characters or fewer."),
    confirmPassword: z.string().min(1, "Please confirm your new password."),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "New password and confirmation do not match.",
    path: ["confirmPassword"],
  })
  .refine((data) => data.currentPassword !== data.newPassword, {
    message: "New password must be different from your current password.",
    path: ["newPassword"],
  });

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;

export interface OwnerProfileDto {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  role: MembershipRole;
  cafeteriaName: string;
  createdAt: string;
  updatedAt: string;
}

export interface ChangePasswordResponse {
  ok: true;
  revokedOtherSessions: number;
}
