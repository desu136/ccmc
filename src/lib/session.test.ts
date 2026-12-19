import { describe, expect, it } from "vitest";
import { buildSessionCookieOptions, isHttpsRequest } from "./session";

describe("session cookie options", () => {
  const expiresAt = new Date("2026-12-31T00:00:00.000Z");

  it("sets secure=true for HTTPS requests and TLS-terminating proxies", () => {
    const directHttps = new Request("https://cafeteria.example.com/api/auth/login");
    expect(isHttpsRequest(directHttps)).toBe(true);
    expect(buildSessionCookieOptions(expiresAt, directHttps)).toMatchObject({
      httpOnly: true,
      secure: true,
      sameSite: "lax",
      path: "/",
    });

    const proxiedHttps = new Request("http://127.0.0.1:3000/api/auth/login", {
      headers: { "x-forwarded-proto": "https" },
    });
    expect(isHttpsRequest(proxiedHttps)).toBe(true);
    expect(buildSessionCookieOptions(expiresAt, proxiedHttps).secure).toBe(true);
  });

  it("sets secure=false for plain HTTP LAN requests so mobile browsers persist the cookie", () => {
    const lanHttp = new Request("http://192.168.1.42:3000/api/auth/login");
    expect(isHttpsRequest(lanHttp)).toBe(false);
    expect(buildSessionCookieOptions(expiresAt, lanHttp)).toMatchObject({
      httpOnly: true,
      secure: false,
      sameSite: "lax",
      path: "/",
    });
  });
});
