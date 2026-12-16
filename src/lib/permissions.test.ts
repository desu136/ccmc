import { describe, expect, it } from "vitest";
import { getPermissionsForRole, hasPermission, PERMISSIONS } from "@/lib/permissions";

describe("Role permission map (IMPL-01)", () => {
  it("grants OWNER every permission", () => {
    for (const permission of PERMISSIONS) {
      expect(hasPermission("OWNER", permission)).toBe(true);
    }
    expect(getPermissionsForRole("OWNER")).toHaveLength(PERMISSIONS.length);
  });

  it("grants STAFF only search, eligibility, and meal recording", () => {
    expect([...getPermissionsForRole("STAFF")].sort()).toEqual([
      "eligibility:read",
      "meals:record",
      "students:search",
    ]);

    expect(hasPermission("STAFF", "students:write")).toBe(false);
    expect(hasPermission("STAFF", "contracts:write")).toBe(false);
    expect(hasPermission("STAFF", "payments:write")).toBe(false);
    expect(hasPermission("STAFF", "payments:refund")).toBe(false);
    expect(hasPermission("STAFF", "meals:void")).toBe(false);
    expect(hasPermission("STAFF", "meals:history")).toBe(false);
    expect(hasPermission("STAFF", "reports:daily")).toBe(false);
    expect(hasPermission("STAFF", "staff:manage")).toBe(false);
  });
});
