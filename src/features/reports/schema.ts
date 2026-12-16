import { z } from "zod";
import { mealHistoryDateSchema } from "@/features/meals/schema";

export const reportMealCodeSchema = z.enum(["BREAKFAST", "LUNCH", "DINNER"]);

export const dailyReportQuerySchema = z.object({
  serviceDate: mealHistoryDateSchema.optional(),
  meal: reportMealCodeSchema.default("BREAKFAST"),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
});

export type DailyReportQueryInput = z.infer<typeof dailyReportQuerySchema>;
export type ReportMealCode = z.infer<typeof reportMealCodeSchema>;
