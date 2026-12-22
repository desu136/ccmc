import { Decimal } from "decimal.js";
import { z } from "zod";
import type { BalanceTransactionType, StudentStatus } from "./enums.js";

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const POSITIVE_MONEY_STRING_PATTERN = /^\d+(?:\.\d{1,2})?$/;
const MAX_NUMERIC_12_2 = new Decimal("9999999999.99");

function isValidIsoCalendarDate(value: string): boolean {
  if (!DATE_PATTERN.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function isValidPositiveMoney(value: string): boolean {
  const trimmed = value.trim();
  if (!POSITIVE_MONEY_STRING_PATTERN.test(trimmed)) return false;
  const decimal = new Decimal(trimmed);
  return decimal.isFinite() && decimal.gt(0) && decimal.lte(MAX_NUMERIC_12_2);
}

const positiveAmountSchema = z
  .string()
  .trim()
  .min(1, "Amount is required.")
  .refine(isValidPositiveMoney, "Amount must be a positive decimal with up to 2 decimal places.");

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
  .refine((v) => !v || z.string().uuid().safeParse(v).success, "Invalid student filter.");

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

export interface BalanceTransactionDto {
  id: string;
  studentId: string;
  studentNumber: string;
  studentName: string;
  studentStatus: StudentStatus;
  type: BalanceTransactionType;
  amount: string;
  currencyCode: string;
  description: string | null;
  createdById: string;
  createdByName: string;
  createdAt: string;
}

export interface BalanceMutationResultDto {
  transaction: BalanceTransactionDto;
  newBalance: string;
  currencyCode: string;
}

export interface StudentBalanceDto {
  studentId: string;
  studentNumber: string;
  fullName: string;
  balance: string;
  currencyCode: string;
  status: StudentStatus;
}
