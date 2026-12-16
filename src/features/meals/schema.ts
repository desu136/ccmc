import { z } from "zod";

export const recordMealSchema = z.object({
  studentId: z.string().uuid("Invalid student ID."),
  mealTypeId: z.coerce.number().int().positive("Select a valid meal type."),
});

export type RecordMealInput = z.infer<typeof recordMealSchema>;

export const mealRecordIdSchema = z.string().uuid("Invalid meal record ID.");

export const voidMealSchema = z.object({
  mealRecordId: mealRecordIdSchema,
  reason: z
    .string()
    .trim()
    .min(3, "A void reason of at least 3 characters is required.")
    .max(500, "Void reason must be 500 characters or less."),
});

export type VoidMealInput = z.infer<typeof voidMealSchema>;

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export const mealHistoryDateSchema = z
  .string()
  .trim()
  .regex(ISO_DATE_RE, "Enter a valid date (YYYY-MM-DD).")
  .refine((value) => {
    const parsed = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
  }, "Enter a valid calendar date.");

export const mealHistoryQuerySchema = z.object({
  serviceDate: mealHistoryDateSchema.optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
});

export type MealHistoryQueryInput = z.infer<typeof mealHistoryQuerySchema>;
