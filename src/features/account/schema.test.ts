import { describe, expect, it } from "vitest";
import { changePasswordSchema, updateProfileSchema } from "@/features/account/schema";

describe("account schemas", () => {
  it("normalizes email and optional phone on profile updates", () => {
    expect(
      updateProfileSchema.parse({
        fullName: "  Main Owner  ",
        email: "  Owner@Cafeteria.LOCAL ",
        phone: "   ",
      }),
    ).toEqual({
      fullName: "Main Owner",
      email: "owner@cafeteria.local",
      phone: null,
    });

    expect(
      updateProfileSchema.parse({
        fullName: "Main Owner",
        email: "owner@cafeteria.local",
        phone: "+251911223344",
      }).phone,
    ).toBe("+251911223344");
  });

  it("rejects empty name, invalid email, and overly long phone", () => {
    expect(
      updateProfileSchema.safeParse({ fullName: "  ", email: "owner@cafeteria.local" }).success,
    ).toBe(false);
    expect(
      updateProfileSchema.safeParse({ fullName: "Owner", email: "not-an-email" }).success,
    ).toBe(false);
    expect(
      updateProfileSchema.safeParse({
        fullName: "Owner",
        email: "owner@cafeteria.local",
        phone: "1".repeat(33),
      }).success,
    ).toBe(false);
  });

  it("validates password change requirements and confirmation match", () => {
    expect(
      changePasswordSchema.safeParse({
        currentPassword: "OldPassword1!",
        newPassword: "NewPassword1!",
        confirmPassword: "NewPassword1!",
      }).success,
    ).toBe(true);

    expect(
      changePasswordSchema.safeParse({
        currentPassword: "OldPassword1!",
        newPassword: "short",
        confirmPassword: "short",
      }).success,
    ).toBe(false);

    expect(
      changePasswordSchema.safeParse({
        currentPassword: "OldPassword1!",
        newPassword: "NewPassword1!",
        confirmPassword: "MismatchPassword1!",
      }).success,
    ).toBe(false);

    expect(
      changePasswordSchema.safeParse({
        currentPassword: "SamePassword1!",
        newPassword: "SamePassword1!",
        confirmPassword: "SamePassword1!",
      }).success,
    ).toBe(false);
  });
});
