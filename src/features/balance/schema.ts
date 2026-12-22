import { z } from "zod";
import { parsePositiveMoney } from "@/lib/money";

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function isValidIsoCalendarDate(value: string): boolean {
  if (!DATE_PATTERN.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

const positiveAmountSchema = z
  .string()
  .trim()
  .min(1, "Amount is required.")
  .refine((val) => {
    try {
      parsePositiveMoney(val);
      return true;
    } catch {
      return false;
    }
  }, "Amount must be a positive decimal with up to 2 decimal places.");

const optionalDescriptionSchema = z
  .string()
  .trim()
  .max(300, "Description must be 300 characters or fewer.")
  .optional()
  .transform((value) => (value && value.length > 0 ? value : null));

export const balanceOperationSchema = z.object({
  studentId: z.string().uuid("Select a valid student."),
  amount: positiveAmountSchema,
  description: optionalDescriptionSchema,
});

export const adjustTransactionSchema = z.object({
  transactionId: z.string().uuid("Invalid transaction ID."),
  reason: z
    .string()
    .trim()
    .min(3, "Adjustment reason must be at least 3 characters.")
    .max(250, "Adjustment reason must be 250 characters or fewer."),
});

const optionalDateString = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v && v.length > 0 ? v : undefined))
  .refine((v) => !v || isValidIsoCalendarDate(v), "Invalid date format (expected YYYY-MM-DD).");

const optionalUuidString = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v && v.length > 0 ? v : undefined))
  .refine(
    (v) => !v || z.string().uuid().safeParse(v).success,
    "Invalid student filter.",
  );

export const transactionFilterSchema = z
  .object({
    type: z.enum(["ALL", "CREDIT", "DEBIT"]).optional().default("ALL"),
    studentId: optionalUuidString,
    q: z
      .string()
      .trim()
      .max(160, "Search query must be 160 characters or fewer.")
      .optional()
      .default(""),
    fromDate: optionalDateString,
    toDate: optionalDateString,
    page: z.coerce.number().int().min(1).default(1),
    pageSize: z.coerce.number().int().min(1).max(100).default(25),
  })
  .refine((data) => !data.fromDate || !data.toDate || data.fromDate <= data.toDate, {
    message: "Start date must be on or before end date.",
    path: ["fromDate"],
  });

export type BalanceOperationInput = z.infer<typeof balanceOperationSchema>;
export type AdjustTransactionInput = z.infer<typeof adjustTransactionSchema>;
export type TransactionFilterInput = z.infer<typeof transactionFilterSchema>;
