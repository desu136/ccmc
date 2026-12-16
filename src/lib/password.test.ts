import { describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "@/lib/password";

describe("Argon2id password hashing", () => {
  it("hashes and verifies matching passwords and rejects wrong ones", async () => {
    const hash = await hashPassword("correct-horse-battery-staple");
    expect(hash.startsWith("argon2id$")).toBe(true);
    await expect(verifyPassword("correct-horse-battery-staple", hash)).resolves.toBe(true);
    await expect(verifyPassword("wrong-password", hash)).resolves.toBe(false);
    await expect(verifyPassword("anything", "invalid-hash")).resolves.toBe(false);
  });

  it("uses unique random salts per hash", async () => {
    const first = await hashPassword("same-password-123");
    const second = await hashPassword("same-password-123");
    expect(first).not.toBe(second);
  });
});
