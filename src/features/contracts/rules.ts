import type { ContractStatus } from "@/generated/prisma/client";
import { formatDateOnly } from "@/lib/time";

/** Parses a `YYYY-MM-DD` string into a UTC-midnight Date for PostgreSQL `DATE`. */
export function parseDateOnly(isoDate: string): Date {
  return new Date(`${isoDate}T00:00:00.000Z`);
}

/**
 * Checks whether a contract is within its validity period using inclusive
 * start and end dates (`startDate <= serviceDate <= endDate`, FR-CON-09 / SRS 9.4).
 */
export function isContractWithinDateRange(
  startDate: Date | string,
  endDate: Date | string,
  serviceDate: Date | string,
): boolean {
  const start = typeof startDate === "string" ? startDate : formatDateOnly(startDate);
  const end = typeof endDate === "string" ? endDate : formatDateOnly(endDate);
  const service = typeof serviceDate === "string" ? serviceDate : formatDateOnly(serviceDate);
  return service >= start && service <= end;
}

/**
 * Derives whether a contract is expired relative to the cafeteria-local service date
 * without storing an EXPIRED status in the database (SRS 9.4).
 */
export function isContractExpired(
  status: ContractStatus,
  endDate: Date | string,
  serviceDate: Date | string,
): boolean {
  if (status === "CANCELLED" || status === "DRAFT") {
    return false;
  }
  const end = typeof endDate === "string" ? endDate : formatDateOnly(endDate);
  const service = typeof serviceDate === "string" ? serviceDate : formatDateOnly(serviceDate);
  return service > end;
}

/** Valid contract state transitions per IMPL-04. */
const ALLOWED_TRANSITIONS: Record<ContractStatus, ReadonlySet<ContractStatus>> = {
  DRAFT: new Set<ContractStatus>(["ACTIVE", "CANCELLED"]),
  ACTIVE: new Set<ContractStatus>(["SUSPENDED", "CANCELLED"]),
  SUSPENDED: new Set<ContractStatus>(["ACTIVE", "CANCELLED"]),
  CANCELLED: new Set<ContractStatus>(),
};

export function canTransitionContractStatus(from: ContractStatus, to: ContractStatus): boolean {
  return ALLOWED_TRANSITIONS[from].has(to);
}
