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

/**
 * Converts a local `YYYY-MM-DD` date in the given IANA timezone to the exact
 * UTC `Date` corresponding to local midnight `00:00:00.000`.
 */
export function getUtcStartOfLocalDate(dateStr: string, timezone: string): Date {
  if (!isValidTimeZone(timezone)) {
    throw new Error(`Invalid cafeteria timezone: ${timezone}`);
  }

  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
  if (!match) {
    throw new Error(`Invalid date string: ${dateStr}`);
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const targetUtcMidnightMs = Date.UTC(year, month - 1, day, 0, 0, 0, 0);

  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });

  const getOffsetMs = (instantMs: number): number => {
    const parts = formatter.formatToParts(new Date(instantMs));
    const y = Number(parts.find((p) => p.type === "year")?.value);
    const m = Number(parts.find((p) => p.type === "month")?.value);
    const d = Number(parts.find((p) => p.type === "day")?.value);
    const h = Number(parts.find((p) => p.type === "hour")?.value);
    const min = Number(parts.find((p) => p.type === "minute")?.value);
    const s = Number(parts.find((p) => p.type === "second")?.value);
    return Date.UTC(y, m - 1, d, h, min, s, 0) - instantMs;
  };

  const firstOffset = getOffsetMs(targetUtcMidnightMs);
  const candidateMs = targetUtcMidnightMs - firstOffset;
  const secondOffset = getOffsetMs(candidateMs);
  return new Date(targetUtcMidnightMs - secondOffset);
}

/**
 * Returns inclusive `[gte, lt)` UTC Date bounds for optional `fromDate` / `toDate`
 * local calendar dates (`YYYY-MM-DD`) in `timezone`.
 */
export function getUtcBoundsForDateRange(
  timezone: string,
  fromDate?: string,
  toDate?: string,
): { gte?: Date; lt?: Date } {
  const result: { gte?: Date; lt?: Date } = {};

  if (fromDate) {
    result.gte = getUtcStartOfLocalDate(fromDate, timezone);
  }

  if (toDate) {
    const endStart = getUtcStartOfLocalDate(toDate, timezone);
    const nextDay = new Date(endStart.getTime() + 26 * 60 * 60 * 1000);
    const nextLocalDateStr = getServiceDateString(timezone, nextDay);
    result.lt = getUtcStartOfLocalDate(nextLocalDateStr, timezone);
  }

  return result;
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
