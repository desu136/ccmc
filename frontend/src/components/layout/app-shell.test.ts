import { describe, expect, it } from "vitest";
import { getNavItemsForRole } from "@/components/layout/app-shell";

describe("AppShell navigation", () => {
  it("shows Dashboard, Students, and Transactions to OWNER", () => {
    expect(getNavItemsForRole("OWNER").map((item) => item.href)).toEqual([
      "/dashboard",
      "/students",
      "/transactions",
    ]);
  });
});
