import { describe, expect, it } from "vitest";
import { createStaffSchema, staffUserIdSchema } from "./schema";

describe("createStaffSchema & staffUserIdSchema", () => {
  it("normalizes email and trims fullName", () => {
    const parsed = createStaffSchema.parse({
      fullName: "  Abebe Kebede  ",
      email: "  Abebe@Cafeteria.Local ",
      password: "Password123!",
    });

    expect(parsed).toEqual({
      fullName: "Abebe Kebede",
      email: "abebe@cafeteria.local",
      password: "Password123!",
    });
  });

  it("rejects short passwords and invalid emails", () => {
    expect(
      createStaffSchema.safeParse({
        fullName: "Abebe",
        email: "not-an-email",
        password: "Password123!",
      }).success,
    ).toBe(false);

    expect(
      createStaffSchema.safeParse({
        fullName: "Abebe",
        email: "abebe@cafeteria.local",
        password: "short",
      }).success,
    ).toBe(false);
  });

  it("validates UUID user IDs", () => {
    expect(staffUserIdSchema.safeParse("11111111-1111-4111-8111-111111111111").success).toBe(true);
    expect(staffUserIdSchema.safeParse("bad-id").success).toBe(false);
  });
});
