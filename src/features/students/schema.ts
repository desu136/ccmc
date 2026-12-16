import { z } from "zod";

const fullNameSchema = z
  .string()
  .trim()
  .min(1, "Full name is required.")
  .max(160, "Full name must be 160 characters or fewer.");

const optionalPhoneSchema = z
  .string()
  .trim()
  .max(32, "Phone number must be 32 characters or fewer.")
  .optional()
  .transform((value) => (value && value.length > 0 ? value : null));

export const createStudentSchema = z.object({
  fullName: fullNameSchema,
  phone: optionalPhoneSchema,
});

export const updateStudentSchema = z.object({
  fullName: fullNameSchema,
  phone: optionalPhoneSchema,
});

export const studentIdSchema = z.string().uuid("Invalid student ID.");

export const searchStudentsSchema = z.object({
  q: z
    .string()
    .trim()
    .min(1, "Enter a student ID or name to search.")
    .max(160, "Search query must be 160 characters or fewer."),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(25).default(10),
});

export type CreateStudentInput = z.infer<typeof createStudentSchema>;
export type UpdateStudentInput = z.infer<typeof updateStudentSchema>;
export type SearchStudentsInput = z.infer<typeof searchStudentsSchema>;
