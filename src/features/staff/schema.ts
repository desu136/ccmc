import { z } from "zod";

export const staffUserIdSchema = z.string().uuid("Invalid staff user ID.");

export const createStaffSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, "Full name must be at least 2 characters.")
    .max(160, "Full name must be 160 characters or less."),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email("Enter a valid email address.")
    .max(254, "Email address is too long."),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters.")
    .max(128, "Password must be 128 characters or less."),
});

export type CreateStaffInput = z.infer<typeof createStaffSchema>;
