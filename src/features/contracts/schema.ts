import { z } from "zod";
import { parsePositiveMoney } from "@/lib/money";

const isoDateStringSchema = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be in YYYY-MM-DD format.");

export const contractIdSchema = z.string().uuid("Invalid contract ID.");
export const mealTypeIdsSchema = z
  .array(z.coerce.number().int().positive())
  .transform((ids) => Array.from(new Set(ids)));

export const contractInputSchema = z
  .object({
    studentId: z.string().uuid("Select a valid student."),
    startDate: isoDateStringSchema,
    endDate: isoDateStringSchema,
    totalAmount: z
      .string()
      .trim()
      .refine((value) => {
        try {
          parsePositiveMoney(value);
          return true;
        } catch {
          return false;
        }
      }, "Total amount must be a positive amount with up to 2 decimal places."),
    mealTypeIds: mealTypeIdsSchema.default([]),
  })
  .refine((data) => data.endDate >= data.startDate, {
    message: "End date must be on or after start date.",
    path: ["endDate"],
  });

export const updateDraftContractSchema = z
  .object({
    startDate: isoDateStringSchema,
    endDate: isoDateStringSchema,
    totalAmount: z
      .string()
      .trim()
      .refine((value) => {
        try {
          parsePositiveMoney(value);
          return true;
        } catch {
          return false;
        }
      }, "Total amount must be a positive amount with up to 2 decimal places."),
    mealTypeIds: mealTypeIdsSchema.default([]),
  })
  .refine((data) => data.endDate >= data.startDate, {
    message: "End date must be on or after start date.",
    path: ["endDate"],
  });

export type CreateContractInput = z.infer<typeof contractInputSchema>;
export type UpdateDraftContractInput = z.infer<typeof updateDraftContractSchema>;
