import type { MembershipRole } from "@/generated/prisma/client";

export const PERMISSIONS = [
  "students:search",
  "eligibility:read",
  "meals:record",
  "students:read",
  "students:write",
  "contracts:read",
  "contracts:write",
  "payments:read",
  "payments:write",
  "payments:refund",
  "meals:history",
  "meals:void",
  "reports:daily",
  "staff:manage",
] as const;

export type Permission = (typeof PERMISSIONS)[number];

/**
 * Single source of truth for role-based permissions (IMPL-01).
 * OWNER has all permissions; STAFF is restricted to search, eligibility, and meal recording.
 */
const ROLE_PERMISSIONS: Record<MembershipRole, ReadonlySet<Permission>> = {
  OWNER: new Set<Permission>(PERMISSIONS),
  STAFF: new Set<Permission>(["students:search", "eligibility:read", "meals:record"]),
};

/** Checks whether a cafeteria membership role grants the requested permission. */
export function hasPermission(role: MembershipRole, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role].has(permission);
}

/** Lists all permissions granted to a role. */
export function getPermissionsForRole(role: MembershipRole): readonly Permission[] {
  return Array.from(ROLE_PERMISSIONS[role]);
}
