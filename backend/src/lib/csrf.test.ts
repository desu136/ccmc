import { describe, expect, it } from "vitest";
import { isSameOriginHeaders } from "./csrf.js";

function makeHeaders(record: Record<string, string>) {
  const lower = Object.fromEntries(
    Object.entries(record).map(([k, v]) => [k.toLowerCase(), v]),
  );
  return { get: (name: string) => lower[name.toLowerCase()] };
}

describe("isSameOriginHeaders", () => {
  it("allows matching Origin and Host", () => {
    expect(
      isSameOriginHeaders(makeHeaders({ host: "localhost:4000", origin: "http://localhost:4000" })),
    ).toBe(true);
  });

  it("prefers X-Forwarded-Host behind reverse proxy", () => {
    expect(
      isSameOriginHeaders(
        makeHeaders({
          host: "backend:4000",
          "x-forwarded-host": "cafeteria.example.com",
          origin: "https://cafeteria.example.com",
        }),
      ),
    ).toBe(true);
  });

  it("rejects mismatched Origin or missing Origin/Referer", () => {
    expect(
      isSameOriginHeaders(makeHeaders({ host: "localhost:4000", origin: "http://evil.local" })),
    ).toBe(false);
    expect(isSameOriginHeaders(makeHeaders({ host: "localhost:4000" }))).toBe(false);
  });
});
