import { describe, expect, it } from "vitest";
import { formatSafeErrorMeta, sanitizeObject } from "./logger";

describe("safe logger sanitization", () => {
  it("redacts secrets, tokens, and personal data keys", () => {
    const sanitized = sanitizeObject({
      event: "auth.error",
      email: "owner@cafeteria.local",
      password: "ChangeMe123!",
      token: "raw-session-token",
      phone: "+251911000000",
      fullName: "Owner Name",
      cafeteriaId: "11111111-1111-4111-8111-111111111111",
      nested: {
        DATABASE_URL: "postgresql://user:pass@localhost:5433/cafeteria_dev",
      },
      detail: "Failed connecting to postgresql://user:pass@localhost:5433/cafeteria_dev",
    });

    expect(sanitized).toEqual({
      event: "auth.error",
      email: "[REDACTED]",
      password: "[REDACTED]",
      token: "[REDACTED]",
      phone: "[REDACTED]",
      fullName: "[REDACTED]",
      cafeteriaId: "11111111-1111-4111-8111-111111111111",
      nested: {
        DATABASE_URL: "[REDACTED]",
      },
      detail: "Failed connecting to [REDACTED_DB_URL]",
    });
  });

  it("extracts only error name and code without stack traces or raw messages", () => {
    const err = new Error("Connection string postgresql://secret@db/app leaked");
    expect(formatSafeErrorMeta(err)).toEqual({
      errorName: "Error",
    });
  });
});
