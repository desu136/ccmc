import { NotFoundError } from "./errors.js";

/**
 * Minimal tenant context required for cafeteria-scoped repository queries.
 * Satisfied structurally by `AuthContext` without coupling `lib/` to auth middleware.
 */
export interface TenantScope {
  cafeteria: {
    id: string;
  };
}

/**
 * Forces every tenant repository query filter to include `cafeteriaId`
 * from the server-verified `AuthContext` (never from client input).
 */
export function scopeWhereByCafeteria<T extends Record<string, unknown>>(
  ctx: TenantScope,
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
