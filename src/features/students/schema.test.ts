import { describe, expect, it } from "vitest";
import { createStudentSchema, searchStudentsSchema } from "@/features/students/schema";

describe("Student Zod schemas", () => {
  it("validates required fullName (max 160) and normalizes optional phone", () => {
    expect(createStudentSchema.parse({ fullName: "  Abebe Bikila  ", phone: "  " })).toEqual({
      fullName: "Abebe Bikila",
      phone: null,
    });

    expect(createStudentSchema.parse({ fullName: "Tigist", phone: "+251911000000" })).toEqual({
      fullName: "Tigist",
      phone: "+251911000000",
    });

    expect(() => createStudentSchema.parse({ fullName: "   " })).toThrow();
    expect(() => createStudentSchema.parse({ fullName: "a".repeat(161) })).toThrow();
  });

  it("validates search query and pagination bounds", () => {
    expect(searchStudentsSchema.parse({ q: "  Abebe  " })).toEqual({
      q: "Abebe",
      status: "ALL",
      page: 1,
      pageSize: 10,
    });
    expect(() => searchStudentsSchema.parse({ q: "   " })).toThrow();
    expect(() => searchStudentsSchema.parse({ q: "a", pageSize: 100 })).toThrow();
  });
});
