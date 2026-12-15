import { describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "@/lib/password";

describe("Argon2id password hashing", () => {
  it("hashes and verifies matching passwords and rejects wrong ones", () => {
    const hash = hashPassword("correct-horse-battery-staple");
    expect(hash.startsWith("argon2id$")).toBe(true);
    expect(verifyPassword("correct-horse-battery-staple", hash)).toBe(true);
    expect(verifyPassword("wrong-password", hash)).toBe(false);
    expect(verifyPassword("anything", "invalid-hash")).toBe(false);
  });

  it("uses unique random salts per hash", () => {
    const first = hashPassword("same-password-123");
    const second = hashPassword("same-password-123");
    expect(first).not.toBe(second);
  });
});
