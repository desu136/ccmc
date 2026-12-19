/**
 * Calendar utilities for contract date calculations.
 * Uses date-only strings (YYYY-MM-DD) to avoid timezone issues.
 */

/**
 * Calculates the end date for a "one calendar month" contract.
 *
 * Rule: end_date = the day before the same day-of-month in the next month
 * If that day does not exist, use the last day of the next month.
 *
 * Examples:
 * - Jan 1 -> Jan 31 (day before Feb 1)
 * - Jan 15 -> Feb 14 (day before Feb 15)
 * - Jan 31 -> Feb 28 (Feb 29/30 do not exist, so last day of Feb)
 * - Jan 31 in leap year -> Feb 29 (last day of Feb in leap year)
 * - Dec 15 -> Jan 14 next year (day before Jan 15)
 *
 * @param startDateString Start date in YYYY-MM-DD format
 * @returns End date in YYYY-MM-DD format (inclusive)
 */
export function calculateCalendarMonthEnd(startDateString: string): string {
  // Parse the start date (note: months are 1-indexed in strings)
  const parts = startDateString.split("-");
  if (parts.length !== 3) {
    throw new Error("Invalid date format: expected YYYY-MM-DD");
  }
  const year = parseInt(parts[0]!, 10);
  const month = parseInt(parts[1]!, 10); // 1-indexed (1-12)
  const day = parseInt(parts[2]!, 10);

  // Calculate target month (what month is "one month later")
  let targetMonth = month + 1;
  let targetYear = year;
  if (targetMonth > 12) {
    targetMonth = 1;
    targetYear += 1;
  }

  // Find the last day of the target month
  const lastDayOfTargetMonth = new Date(targetYear, targetMonth, 0).getDate();

  // If the original day exists in the target month, use it
  // Otherwise, use the last day of the target month
  const targetDay = Math.min(day, lastDayOfTargetMonth);

  // If day doesn't exist in target month (e.g., Jan 31 -> Feb 31),
  // then targetDay was clamped to the last day, which IS our end date
  const dayDidNotExist = day > lastDayOfTargetMonth;

  if (dayDidNotExist) {
    // The end date is the last day of the target month
    const endDate = new Date(targetYear, targetMonth - 1, targetDay);
    const resultYear = endDate.getFullYear();
    const resultMonth = String(endDate.getMonth() + 1).padStart(2, "0");
    const resultDay = String(endDate.getDate()).padStart(2, "0");
    return `${resultYear}-${resultMonth}-${resultDay}`;
  }

  // Otherwise, the end date is one day before the target day
  const targetDate = new Date(targetYear, targetMonth - 1, targetDay);
  const endDate = new Date(targetDate);
  endDate.setDate(endDate.getDate() - 1);

  // Format back to YYYY-MM-DD
  const resultYear = endDate.getFullYear();
  const resultMonth = String(endDate.getMonth() + 1).padStart(2, "0");
  const resultDay = String(endDate.getDate()).padStart(2, "0");

  return `${resultYear}-${resultMonth}-${resultDay}`;
}

/**
 * Calculates the end date for an "N days" contract.
 *
 * Rule: end_date = start_date + N - 1 day (inclusive)
 * So if startDate is day 1 and numDays is 30, the contract covers 30 days
 * and endDate is day 30 (not day 31).
 *
 * @param startDateString Start date in YYYY-MM-DD format
 * @param numDays Number of days (must be >= 1)
 * @returns End date in YYYY-MM-DD format (inclusive)
 */
export function calculateNDaysEnd(startDateString: string, numDays: number): string {
  if (numDays < 1) {
    throw new Error("numDays must be at least 1");
  }

  const parts = startDateString.split("-");
  if (parts.length !== 3) {
    throw new Error("Invalid date format: expected YYYY-MM-DD");
  }
  const year = parseInt(parts[0]!, 10);
  const month = parseInt(parts[1]!, 10);
  const day = parseInt(parts[2]!, 10);

  // Create date and add (numDays - 1) to get inclusive end
  const startDate = new Date(year, month - 1, day); // month is 0-indexed in Date
  const endDate = new Date(startDate);
  endDate.setDate(endDate.getDate() + numDays - 1);

  const resultYear = endDate.getFullYear();
  const resultMonth = String(endDate.getMonth() + 1).padStart(2, "0");
  const resultDay = String(endDate.getDate()).padStart(2, "0");

  return `${resultYear}-${resultMonth}-${resultDay}`;
}

/**
 * Checks if a date string is after another date string (both YYYY-MM-DD).
 * Returns true if dateA > dateB.
 */
export function isDateAfter(dateAString: string, dateBString: string): boolean {
  return dateAString > dateBString; // String comparison works for YYYY-MM-DD
}

/**
 * Checks if a date string is on or after another date string (both YYYY-MM-DD).
 * Returns true if dateA >= dateB.
 */
export function isDateOnOrAfter(dateAString: string, dateBString: string): boolean {
  return dateAString >= dateBString;
}

/**
 * Returns the later of two dates (both YYYY-MM-DD format).
 */
export function getLaterDate(dateAString: string, dateBString: string): string {
  return dateAString > dateBString ? dateAString : dateBString;
}

/**
 * Adds N days to a date string (YYYY-MM-DD).
 * Returns the result as YYYY-MM-DD.
 */
export function addDaysToDateString(dateString: string, numDays: number): string {
  const parts = dateString.split("-");
  if (parts.length !== 3) {
    throw new Error("Invalid date format: expected YYYY-MM-DD");
  }
  const year = parseInt(parts[0]!, 10);
  const month = parseInt(parts[1]!, 10);
  const day = parseInt(parts[2]!, 10);

  const date = new Date(year, month - 1, day);
  date.setDate(date.getDate() + numDays);

  const resultYear = date.getFullYear();
  const resultMonth = String(date.getMonth() + 1).padStart(2, "0");
  const resultDay = String(date.getDate()).padStart(2, "0");

  return `${resultYear}-${resultMonth}-${resultDay}`;
}
