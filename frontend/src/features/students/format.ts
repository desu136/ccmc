const STUDENT_NUMBER_PREFIX = "CAF-";
const STUDENT_NUMBER_PAD_LENGTH = 6;

/** Formats a numeric student_number (e.g. 125n) as `CAF-000125` (IMPL-03). */
export function formatStudentNumber(studentNumber: bigint | number | string): string {
  const raw = typeof studentNumber === "bigint" ? studentNumber.toString() : String(studentNumber);
  if (!/^\d+$/.test(raw)) {
    throw new Error(`Invalid student number: ${raw}`);
  }
  return `${STUDENT_NUMBER_PREFIX}${raw.padStart(STUDENT_NUMBER_PAD_LENGTH, "0")}`;
}

/**
 * Parses an exact student ID search input (`CAF-000125`, `caf-125`, `000125`, or `125`)
 * into a positive BigInt, or returns `null` if the input is not a student-number query.
 */
export function parseStudentNumberQuery(raw: string): bigint | null {
  const trimmed = raw.trim().toUpperCase();
  if (!trimmed) return null;

  const withoutPrefix = trimmed.startsWith(STUDENT_NUMBER_PREFIX)
    ? trimmed.slice(STUDENT_NUMBER_PREFIX.length)
    : trimmed;

  if (!/^\d{1,18}$/.test(withoutPrefix)) {
    return null;
  }

  const parsed = BigInt(withoutPrefix);
  return parsed > BigInt(0) ? parsed : null;
}
