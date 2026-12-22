import { describe, expect, it } from "vitest";
import {
  formatDateOnly,
  formatTimestampInTimeZone,
  getServiceDate,
  getServiceDateString,
  getUtcBoundsForDateRange,
  isValidTimeZone,
} from "@/lib/time";

describe("time helpers (Africa/Addis_Ababa while server runs in UTC)", () => {
  it("computes the service date on both sides of midnight in Africa/Addis_Ababa (UTC+3)", () => {
    // 20:59:59.999 UTC = 23:59:59.999 EAT (same calendar date)
    const justBeforeAddisMidnight = new Date("2026-12-15T20:59:59.999Z");
    expect(getServiceDateString("Africa/Addis_Ababa", justBeforeAddisMidnight)).toBe("2026-12-15");
    expect(formatDateOnly(getServiceDate("Africa/Addis_Ababa", justBeforeAddisMidnight))).toBe(
      "2026-12-15",
    );

    // 21:00:00.000 UTC = 00:00:00.000 EAT next day
    const atAddisMidnight = new Date("2026-12-15T21:00:00.000Z");
    expect(getServiceDateString("Africa/Addis_Ababa", atAddisMidnight)).toBe("2026-12-16");
    expect(formatDateOnly(getServiceDate("Africa/Addis_Ababa", atAddisMidnight))).toBe(
      "2026-12-16",
    );

    // Meanwhile in UTC itself, 21:00:00Z is still 2026-12-15
    expect(getServiceDateString("UTC", atAddisMidnight)).toBe("2026-12-15");
  });

  it("handles month and year rollovers at Africa/Addis_Ababa midnight", () => {
    const beforeNewYearEat = new Date("2026-12-31T20:59:59.000Z");
    const atNewYearEat = new Date("2026-12-31T21:00:00.000Z");

    expect(getServiceDateString("Africa/Addis_Ababa", beforeNewYearEat)).toBe("2026-12-31");
    expect(getServiceDateString("Africa/Addis_Ababa", atNewYearEat)).toBe("2027-01-01");
  });

  it("validates IANA timezones and rejects invalid ones", () => {
    expect(isValidTimeZone("Africa/Addis_Ababa")).toBe(true);
    expect(isValidTimeZone("")).toBe(false);
    expect(isValidTimeZone("Mars/Olympus_Mons")).toBe(false);

    expect(() => getServiceDateString("Invalid/Zone", new Date())).toThrow(
      "Invalid cafeteria timezone",
    );
  });

  it("formats timestamps in the configured timezone", () => {
    const instant = new Date("2026-12-15T21:05:00.000Z");
    const formatted = formatTimestampInTimeZone(instant, "Africa/Addis_Ababa");
    expect(formatted).toContain("Dec 16, 2026");
    expect(formatted).toContain("00:05");
  });

  it("computes UTC bounds for local date ranges in Africa/Addis_Ababa", () => {
    const bounds = getUtcBoundsForDateRange("Africa/Addis_Ababa", "2026-12-21", "2026-12-21");
    expect(bounds.gte?.toISOString()).toBe("2026-12-20T21:00:00.000Z");
    expect(bounds.lt?.toISOString()).toBe("2026-12-21T21:00:00.000Z");
  });
});
