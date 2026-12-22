import { describe, expect, it } from "vitest";
import { formatSafeErrorMeta, sanitizeObject } from "./logger.js";

describe("logger sanitization", () => {
  it("redacts sensitive keys and postgres URLs", () => {
    const out = sanitizeObject({
      password: "secret",
      email: "a@b.com",
      message: "failed postgresql://user:pass@host:5432/db",
    });
    expect(out.password).toBe("[REDACTED]");
    expect(out.email).toBe("[REDACTED]");
    expect(out.message).toBe("failed [REDACTED_DB_URL]");
  });

  it("omits stack traces from error metadata", () => {
    const err = new Error("boom");
    const meta = formatSafeErrorMeta(err);
    expect(meta).toEqual({ errorName: "Error" });
    expect("stack" in meta).toBe(false);
  });
});
