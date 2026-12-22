import { describe, expect, it } from "vitest";
import { getPermissionsForRole, hasPermission, PERMISSIONS } from "@/lib/permissions";

describe("Role permission map", () => {
  it("grants OWNER every permission", () => {
    for (const permission of PERMISSIONS) {
      expect(hasPermission("OWNER", permission)).toBe(true);
    }
    expect(getPermissionsForRole("OWNER")).toHaveLength(PERMISSIONS.length);
  });
});
