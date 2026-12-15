/** Checks whether a string is a valid IANA timezone identifier. */
export function isValidTimeZone(timezone: string): boolean {
  if (!timezone.trim()) {
    return false;
  }
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: timezone });
    return true;
  } catch {
    return false;
  }
}

/**
 * Computes the local calendar date (YYYY-MM-DD) for `now` in the cafeteria's
 * configured IANA timezone, independent of the host/server timezone.
 */
export function getServiceDateString(timezone: string, now: Date = new Date()): string {
  if (!isValidTimeZone(timezone)) {
    throw new Error(`Invalid cafeteria timezone: ${timezone}`);
  }

  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });

  const parts = formatter.formatToParts(now);
  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  const day = parts.find((part) => part.type === "day")?.value;

  if (!year || !month || !day) {
    throw new Error(`Failed to resolve service date parts for timezone: ${timezone}`);
  }

  return `${year}-${month}-${day}`;
}

/**
 * Returns a UTC-midnight Date representing the cafeteria's local service date,
 * suitable for PostgreSQL `DATE` / Prisma `@db.Date` columns.
 */
export function getServiceDate(timezone: string, now: Date = new Date()): Date {
  const isoDate = getServiceDateString(timezone, now);
  return new Date(`${isoDate}T00:00:00.000Z`);
}

/** Formats a UTC-midnight `DATE` value as `YYYY-MM-DD`. */
export function formatDateOnly(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** Formats a timestamp for display in the cafeteria's configured timezone. */
export function formatTimestampInTimeZone(date: Date, timezone: string): string {
  if (!isValidTimeZone(timezone)) {
    throw new Error(`Invalid cafeteria timezone: ${timezone}`);
  }

  return new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
}
