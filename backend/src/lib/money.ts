import { Decimal } from "decimal.js";

/**
 * Boundary input for money values: either an existing `decimal.js` Decimal,
 * a string representation, or a Prisma `Decimal`-like object.
 * JavaScript `number` is intentionally excluded to prevent float precision bugs.
 */
export type MoneyInput = Decimal | string | { toFixed(dp?: number): string; toString(): string };

const MAX_NUMERIC_12_2 = new Decimal("9999999999.99");
const MONEY_STRING_PATTERN = /^-?\d+(?:\.\d{1,2})?$/;
const POSITIVE_MONEY_STRING_PATTERN = /^\d+(?:\.\d{1,2})?$/;

/**
 * Converts a boundary money value (such as Prisma's Decimal or a validated string)
 * into a `decimal.js` Decimal instance without touching JavaScript `number`.
 */
export function toDecimal(value: MoneyInput): Decimal {
  if (value instanceof Decimal) {
    if (!value.isFinite()) {
      throw new Error("Money value must be finite");
    }
    return value;
  }

  const raw = typeof value === "string" ? value.trim() : value.toString().trim();
  if (!MONEY_STRING_PATTERN.test(raw)) {
    throw new Error(`Invalid money value: "${raw}"`);
  }

  const decimal = new Decimal(raw);
  if (!decimal.isFinite() || decimal.abs().gt(MAX_NUMERIC_12_2)) {
    throw new Error(`Money value out of NUMERIC(12,2) range: "${raw}"`);
  }

  return decimal;
}

/** Parses and validates a strictly positive user-entered amount for NUMERIC(12,2). */
export function parsePositiveMoney(raw: string): Decimal {
  const trimmed = raw.trim();
  if (!POSITIVE_MONEY_STRING_PATTERN.test(trimmed)) {
    throw new Error("Amount must be a valid positive decimal with up to 2 decimal places");
  }

  const decimal = toDecimal(trimmed);
  if (decimal.lte(0)) {
    throw new Error("Amount must be greater than zero");
  }

  return decimal;
}

/** Adds two money values with exact decimal arithmetic. */
export function addMoney(a: MoneyInput, b: MoneyInput): Decimal {
  return toDecimal(a).plus(toDecimal(b));
}

/** Sums an array of money values with exact decimal arithmetic. */
export function sumMoney(values: readonly MoneyInput[]): Decimal {
  return values.reduce<Decimal>((acc, value) => acc.plus(toDecimal(value)), new Decimal(0));
}

/** Subtracts `b` from `a` with exact decimal arithmetic. */
export function subtractMoney(a: MoneyInput, b: MoneyInput): Decimal {
  return toDecimal(a).minus(toDecimal(b));
}

/** Compares two money values (`-1`, `0`, or `1`). */
export function compareMoney(a: MoneyInput, b: MoneyInput): -1 | 0 | 1 {
  const cmp = toDecimal(a).comparedTo(toDecimal(b));
  if (cmp < 0) return -1;
  if (cmp > 0) return 1;
  return 0;
}

/** Returns true when `a >= b`. */
export function isMoneyGreaterThanOrEqual(a: MoneyInput, b: MoneyInput): boolean {
  return compareMoney(a, b) >= 0;
}

/** Formats a money value as a fixed 2-decimal string (e.g. `"1500.00"`). */
export function toMoneyString(value: MoneyInput): string {
  return toDecimal(value).toFixed(2);
}

/**
 * Formats a money value with currency code prefix and thousands separators
 * using pure string formatting (e.g. `ETB 1,250.00`, no float conversion).
 */
export function formatMoney(value: MoneyInput, currencyCode: string): string {
  const normalizedCode = currencyCode.trim().toUpperCase();
  if (!/^[A-Z]{3}$/.test(normalizedCode)) {
    throw new Error(`Invalid currency code: "${currencyCode}"`);
  }

  const fixed = toDecimal(value).toFixed(2);
  const isNegative = fixed.startsWith("-");
  const unsigned = isNegative ? fixed.slice(1) : fixed;
  const [integerPart = "0", fractionPart = "00"] = unsigned.split(".");
  const groupedInteger = integerPart.replace(/\B(?=(\d{3})+(?!\d))/g, ",");

  return `${isNegative ? "-" : ""}${normalizedCode} ${groupedInteger}.${fractionPart}`;
}
