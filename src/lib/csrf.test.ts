import { describe, expect, it } from "vitest";
import { getClientIp, isSameOriginRequest } from "@/lib/csrf";

describe("CSRF same-origin verification", () => {
  it("accepts matching Origin and Host headers", () => {
    const req = new Request("http://127.0.0.1:3000/api/auth/login", {
      method: "POST",
      headers: {
        host: "127.0.0.1:3000",
        origin: "http://127.0.0.1:3000",
      },
    });
    expect(isSameOriginRequest(req)).toBe(true);
  });

  it("accepts matching Referer when Origin is absent", () => {
    const req = new Request("https://cafeteria.example.com/api/auth/logout", {
      method: "POST",
      headers: {
        "x-forwarded-host": "cafeteria.example.com",
        referer: "https://cafeteria.example.com/meal-check",
      },
    });
    expect(isSameOriginRequest(req)).toBe(true);
  });

  it("rejects mismatched Origin, invalid Origin, or missing Origin/Referer", () => {
    expect(
      isSameOriginRequest(
        new Request("http://127.0.0.1:3000/api/auth/login", {
          method: "POST",
          headers: {
            host: "127.0.0.1:3000",
            origin: "https://evil.example.com",
          },
        }),
      ),
    ).toBe(false);

    expect(
      isSameOriginRequest(
        new Request("http://127.0.0.1:3000/api/auth/login", {
          method: "POST",
          headers: {
            host: "127.0.0.1:3000",
          },
        }),
      ),
    ).toBe(false);

    expect(
      isSameOriginRequest(
        new Request("http://127.0.0.1:3000/api/auth/login", {
          method: "POST",
          headers: {
            host: "127.0.0.1:3000",
            origin: "not-a-url",
          },
        }),
      ),
    ).toBe(false);
  });
});

describe("getClientIp", () => {
  it("extracts first IP from x-forwarded-for or falls back cleanly", () => {
    const req = new Request("http://127.0.0.1:3000", {
      headers: { "x-forwarded-for": "203.0.113.5, 10.0.0.1" },
    });
    expect(getClientIp(req)).toBe("203.0.113.5");
    expect(getClientIp(new Request("http://127.0.0.1:3000"))).toBe("unknown");
  });
});
