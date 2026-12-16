import type { AuthContext } from "@/lib/auth-guard";
import { NotFoundError } from "@/lib/errors";

/**
 * Forces every tenant repository query filter to include `cafeteriaId`
 * from the server-verified `AuthContext` (never from client input).
 */
export function scopeWhereByCafeteria<T extends Record<string, unknown>>(
  ctx: AuthContext,
  where: T,
): Omit<T, "cafeteriaId"> & { cafeteriaId: string } {
  return {
    ...where,
    cafeteriaId: ctx.cafeteria.id,
  };
}

/**
 * Unwraps a cafeteria-scoped lookup, throwing `NotFoundError` when null so
 * records from another cafeteria behave identically to non-existent records.
 */
export function assertTenantRecord<T>(record: T | null): T {
  if (!record) {
    throw new NotFoundError();
  }
  return record;
}
