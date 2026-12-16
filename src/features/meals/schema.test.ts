import { describe, expect, it } from "vitest";
import { mealHistoryDateSchema, mealHistoryQuerySchema, voidMealSchema } from "./schema";

describe("voidMealSchema", () => {
  const validId = "11111111-1111-4111-8111-111111111111";

  it("trims and accepts a valid void request", () => {
    const parsed = voidMealSchema.parse({
      mealRecordId: validId,
      reason: "  Wrong student selected at rush hour  ",
    });

    expect(parsed).toEqual({
      mealRecordId: validId,
      reason: "Wrong student selected at rush hour",
    });
  });

  it("rejects empty or whitespace-only reason", () => {
    const result = voidMealSchema.safeParse({
      mealRecordId: validId,
      reason: "   ",
    });
    expect(result.success).toBe(false);
  });

  it("rejects invalid mealRecordId", () => {
    const result = voidMealSchema.safeParse({
      mealRecordId: "not-a-uuid",
      reason: "Duplicate entry",
    });
    expect(result.success).toBe(false);
  });
});

describe("mealHistoryDateSchema & mealHistoryQuerySchema", () => {
  it("accepts valid YYYY-MM-DD calendar dates and defaults pagination", () => {
    expect(mealHistoryDateSchema.parse("2026-02-28")).toBe("2026-02-28");
    expect(mealHistoryQuerySchema.parse({})).toEqual({
      page: 1,
      pageSize: 25,
    });
  });

  it("rejects impossible calendar dates like 2026-02-30", () => {
    expect(mealHistoryDateSchema.safeParse("2026-02-30").success).toBe(false);
    expect(mealHistoryDateSchema.safeParse("02/28/2026").success).toBe(false);
  });
});
