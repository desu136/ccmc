import { describe, expect, it } from "vitest";
import { getNavItemsForRole } from "@/components/ui/app-shell";

describe("AppShell role navigation", () => {
  it("shows only Meal Check to STAFF", () => {
    expect(getNavItemsForRole("STAFF")).toEqual([{ href: "/meal-check", label: "Meal Check" }]);
  });

  it("shows Meal Check, Students, Reports, and Staff to OWNER", () => {
    expect(getNavItemsForRole("OWNER").map((item) => item.href)).toEqual([
      "/meal-check",
      "/students",
      "/reports/daily",
      "/staff",
    ]);
  });
});
