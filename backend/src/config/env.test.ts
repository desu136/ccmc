import { describe, expect, it } from "vitest";
import { getTestDatabaseUrl, parseServerEnv } from "./env.js";

describe("backend server env", () => {
  it("parses valid env with default port and trust proxy", () => {
    const parsed = parseServerEnv({
      NODE_ENV: "production",
      DATABASE_URL: "postgresql://user:pass@localhost:5433/cafeteria_dev",
      TEST_DATABASE_URL: "",
    });
    expect(parsed.NODE_ENV).toBe("production");
    expect(parsed.PORT).toBe(4000);
    expect(parsed.HOST).toBe("127.0.0.1");
    expect(parsed.TRUST_PROXY).toBe(false);
    expect(parsed.TEST_DATABASE_URL).toBeUndefined();
  });

  it("parses custom port and trust proxy values", () => {
    const parsed = parseServerEnv({
      NODE_ENV: "development",
      PORT: "5050",
      TRUST_PROXY: "1",
      DATABASE_URL: "postgresql://user:pass@localhost:5433/cafeteria_dev",
    });
    expect(parsed.PORT).toBe(5050);
    expect(parsed.TRUST_PROXY).toBe(1);
  });

  it("rejects shared test and dev database URLs", () => {
    expect(() =>
      getTestDatabaseUrl({
        DATABASE_URL: "postgresql://user:pass@localhost:5433/cafeteria_dev",
        TEST_DATABASE_URL: "postgresql://user:pass@localhost:5433/cafeteria_dev",
      }),
    ).toThrow("TEST_DATABASE_URL must be distinct from DATABASE_URL");
  });
});
