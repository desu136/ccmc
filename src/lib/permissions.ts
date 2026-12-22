import type { MembershipRole } from "@/generated/prisma/client";

export const PERMISSIONS = [
  "dashboard:read",
  "students:search",
  "students:read",
  "students:write",
  "balance:read",
  "balance:credit",
  "balance:debit",
  "transactions:read",
  "account:manage",
] as const;

export type Permission = (typeof PERMISSIONS)[number];

/**
 * Single source of truth for role-based permissions.
 * All cafeteria balance and student operations belong exclusively to the OWNER.
 */
const ROLE_PERMISSIONS: Record<MembershipRole, ReadonlySet<Permission>> = {
  OWNER: new Set<Permission>(PERMISSIONS),
};

/** Checks whether a cafeteria membership role grants the requested permission. */
export function hasPermission(role: MembershipRole, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role].has(permission);
}

/** Lists all permissions granted to a role. */
export function getPermissionsForRole(role: MembershipRole): readonly Permission[] {
  return Array.from(ROLE_PERMISSIONS[role]);
}
