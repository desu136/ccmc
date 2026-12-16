import { describe, expect, it } from "vitest";
import { formatStudentNumber, parseStudentNumberQuery } from "@/features/students/format";

describe("Student number formatting and parsing (IMPL-03)", () => {
  it("formats student numbers with CAF- prefix and 6-digit zero padding", () => {
    expect(formatStudentNumber(1n)).toBe("CAF-000001");
    expect(formatStudentNumber(125n)).toBe("CAF-000125");
    expect(formatStudentNumber(1234567n)).toBe("CAF-1234567");
  });

  it("parses CAF-prefixed, zero-padded, and bare numeric queries", () => {
    expect(parseStudentNumberQuery("CAF-000125")).toBe(125n);
    expect(parseStudentNumberQuery("caf-125")).toBe(125n);
    expect(parseStudentNumberQuery("000125")).toBe(125n);
    expect(parseStudentNumberQuery("125")).toBe(125n);
    expect(parseStudentNumberQuery("0")).toBeNull();
    expect(parseStudentNumberQuery("Abebe")).toBeNull();
    expect(parseStudentNumberQuery("")).toBeNull();
  });
});
