"use server";

import { revalidatePath } from "next/cache";
import { voidMealRecord } from "@/features/meals/service";
import { requireApiSession } from "@/lib/auth-guard";
import { getDb } from "@/lib/db";
import { AppError } from "@/lib/errors";

export type MealActionResult =
  { ok: true; mealRecordId: string; studentId: string } | { ok: false; error: string };

function toSafeActionError(error: unknown, fallback: string): MealActionResult {
  if (error instanceof AppError) {
    return { ok: false, error: error.message };
  }
  return { ok: false, error: fallback };
}

export async function voidMealAction(input: {
  mealRecordId: string;
  reason: string;
}): Promise<MealActionResult> {
  try {
    const ctx = await requireApiSession("meals:void");
    const voided = await voidMealRecord(getDb(), ctx, input);
    revalidatePath(`/students/${voided.studentId}`);
    revalidatePath("/meals/history");
    revalidatePath("/reports/daily");
    revalidatePath("/meal-check");
    return {
      ok: true,
      mealRecordId: voided.id,
      studentId: voided.studentId,
    };
  } catch (error) {
    return toSafeActionError(error, "Unable to void meal record. Please try again.");
  }
}
