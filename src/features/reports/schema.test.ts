import { describe, expect, it } from "vitest";
import { dailyReportQuerySchema } from "./schema";

describe("dailyReportQuerySchema", () => {
  it("applies defaults for meal, page, and pageSize", () => {
    expect(dailyReportQuerySchema.parse({})).toEqual({
      meal: "BREAKFAST",
      page: 1,
      pageSize: 25,
    });
  });

  it("accepts valid serviceDate, meal code, and pagination", () => {
    expect(
      dailyReportQuerySchema.parse({
        serviceDate: "2026-12-16",
        meal: "LUNCH",
        page: "2",
        pageSize: "10",
      }),
    ).toEqual({
      serviceDate: "2026-12-16",
      meal: "LUNCH",
      page: 2,
      pageSize: 10,
    });
  });

  it("rejects invalid meal code or calendar date", () => {
    expect(dailyReportQuerySchema.safeParse({ meal: "SNACK" }).success).toBe(false);
    expect(dailyReportQuerySchema.safeParse({ serviceDate: "2026-02-30" }).success).toBe(false);
  });
});
