import { describe, expect, it } from "vitest";
import {
  addDaysToDateString,
  calculateCalendarMonthEnd,
  calculateNDaysEnd,
  getLaterDate,
  isDateAfter,
  isDateOnOrAfter,
} from "@/lib/calendar";

describe("Calendar utilities", () => {
  describe("calculateCalendarMonthEnd", () => {
    it("Jan 1 -> Jan 31 (day before Feb 1)", () => {
      expect(calculateCalendarMonthEnd("2027-01-01")).toBe("2027-01-31");
    });

    it("Jan 15 -> Feb 14 (day before Feb 15)", () => {
      expect(calculateCalendarMonthEnd("2027-01-15")).toBe("2027-02-14");
    });

    it("Jan 31 -> Feb 28 (Feb 29/30 do not exist)", () => {
      expect(calculateCalendarMonthEnd("2027-01-31")).toBe("2027-02-28");
    });

    it("Jan 31 in leap year -> Feb 29 (last day of Feb)", () => {
      expect(calculateCalendarMonthEnd("2024-01-31")).toBe("2024-02-29");
    });

    it("Dec 15 -> Jan 14 next year (day before Jan 15)", () => {
      expect(calculateCalendarMonthEnd("2026-12-15")).toBe("2027-01-14");
    });

    it("Feb 28 -> Mar 27 (non-leap year)", () => {
      expect(calculateCalendarMonthEnd("2027-02-28")).toBe("2027-03-27");
    });

    it("Mar 31 -> Apr 30 (Apr has 30 days, so last day of Apr)", () => {
      expect(calculateCalendarMonthEnd("2027-03-31")).toBe("2027-04-30");
    });
  });

  describe("calculateNDaysEnd", () => {
    it("1 day contract: start = end", () => {
      expect(calculateNDaysEnd("2027-01-01", 1)).toBe("2027-01-01");
    });

    it("30 day contract from Jan 1 -> Jan 30", () => {
      expect(calculateNDaysEnd("2027-01-01", 30)).toBe("2027-01-30");
    });

    it("7 day contract from Jan 15 -> Jan 21", () => {
      expect(calculateNDaysEnd("2027-01-15", 7)).toBe("2027-01-21");
    });

    it("month-end crossing: 30 day contract from Dec 15 -> Jan 13", () => {
      expect(calculateNDaysEnd("2026-12-15", 30)).toBe("2027-01-13");
    });

    it("leap year handling: 60 day contract from Jan 1 -> Feb 29", () => {
      expect(calculateNDaysEnd("2024-01-01", 60)).toBe("2024-02-29");
    });
  });

  describe("isDateAfter", () => {
    it("returns true when dateA > dateB", () => {
      expect(isDateAfter("2027-02-01", "2027-01-31")).toBe(true);
    });

    it("returns false when dateA < dateB", () => {
      expect(isDateAfter("2027-01-31", "2027-02-01")).toBe(false);
    });

    it("returns false when dates are equal", () => {
      expect(isDateAfter("2027-01-31", "2027-01-31")).toBe(false);
    });
  });

  describe("isDateOnOrAfter", () => {
    it("returns true when dateA > dateB", () => {
      expect(isDateOnOrAfter("2027-02-01", "2027-01-31")).toBe(true);
    });

    it("returns true when dateA = dateB", () => {
      expect(isDateOnOrAfter("2027-01-31", "2027-01-31")).toBe(true);
    });

    it("returns false when dateA < dateB", () => {
      expect(isDateOnOrAfter("2027-01-30", "2027-01-31")).toBe(false);
    });
  });

  describe("getLaterDate", () => {
    it("returns the later date", () => {
      expect(getLaterDate("2027-01-15", "2027-02-01")).toBe("2027-02-01");
    });

    it("returns the later date (reversed order)", () => {
      expect(getLaterDate("2027-02-01", "2027-01-15")).toBe("2027-02-01");
    });

    it("returns the date when both are equal", () => {
      expect(getLaterDate("2027-01-15", "2027-01-15")).toBe("2027-01-15");
    });
  });

  describe("addDaysToDateString", () => {
    it("adds 1 day", () => {
      expect(addDaysToDateString("2027-01-01", 1)).toBe("2027-01-02");
    });

    it("adds 30 days", () => {
      expect(addDaysToDateString("2027-01-01", 30)).toBe("2027-01-31");
    });

    it("crosses month boundary", () => {
      expect(addDaysToDateString("2027-01-31", 1)).toBe("2027-02-01");
    });

    it("crosses year boundary", () => {
      expect(addDaysToDateString("2027-12-31", 1)).toBe("2028-01-01");
    });

    it("adds 0 days returns same date", () => {
      expect(addDaysToDateString("2027-01-15", 0)).toBe("2027-01-15");
    });
  });
});
