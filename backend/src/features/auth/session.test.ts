import { describe, expect, it } from "vitest";
import { buildSessionCookieOptions, isHttpsRequest, SESSION_COOKIE_NAME } from "./session.js";

describe("session cookie helpers", () => {
  it("detects HTTPS via x-forwarded-proto and protocol", () => {
    expect(
      isHttpsRequest({
        protocol: "http",
        get: (name: string) => (name.toLowerCase() === "x-forwarded-proto" ? "https" : undefined),
      }),
    ).toBe(true);

    expect(
      isHttpsRequest({
        protocol: "http",
        get: () => undefined,
      }),
    ).toBe(false);
  });

  it("enforces HttpOnly, SameSite=Lax, and root path", () => {
    const expiresAt = new Date("2026-12-31T00:00:00.000Z");
    const opts = buildSessionCookieOptions(expiresAt, {
      protocol: "https",
      get: () => undefined,
    });
    expect(SESSION_COOKIE_NAME).toBe("cafeteria_session");
    expect(opts.httpOnly).toBe(true);
    expect(opts.secure).toBe(true);
    expect(opts.sameSite).toBe("lax");
    expect(opts.path).toBe("/");
    expect(opts.expires).toEqual(expiresAt);
  });
});
