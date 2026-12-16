import { z } from "zod";
import { parsePositiveMoney } from "@/lib/money";

export const paymentIdSchema = z.string().uuid("Invalid payment ID.");

export const paymentMethodSchema = z.enum(["CASH", "BANK_TRANSFER", "MOBILE_MONEY", "OTHER"]);

export const recordPaymentSchema = z.object({
  contractId: z.string().uuid("Invalid contract ID."),
  amount: z
    .string()
    .trim()
    .refine((value) => {
      try {
        parsePositiveMoney(value);
        return true;
      } catch {
        return false;
      }
    }, "Payment amount must be greater than zero with up to 2 decimal places."),
  method: paymentMethodSchema,
  reference: z
    .string()
    .trim()
    .max(160, "Reference must be 160 characters or fewer.")
    .optional()
    .transform((value) => (value && value.length > 0 ? value : null)),
  moneyReceived: z.boolean().default(false),
});

export const refundPaymentSchema = z.object({
  paymentId: paymentIdSchema,
  reason: z
    .string()
    .trim()
    .min(1, "Refund reason is required.")
    .max(300, "Refund reason must be 300 characters or fewer."),
});

export type RecordPaymentInput = z.infer<typeof recordPaymentSchema>;
export type RefundPaymentInput = z.infer<typeof refundPaymentSchema>;
