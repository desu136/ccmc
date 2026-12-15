import { describe, expect, it } from "vitest";
import { getTestDatabaseUrl, parseServerEnv } from "@/lib/env";

describe("parseServerEnv", () => {
  it("parses valid development environment", () => {
    const parsed = parseServerEnv({
      NODE_ENV: "development",
      DATABASE_URL: "postgresql://cafeteria:pass@127.0.0.1:5433/cafeteria_dev",
      TEST_DATABASE_URL: "postgresql://cafeteria:pass@127.0.0.1:5434/cafeteria_test",
    });

    expect(parsed.NODE_ENV).toBe("development");
    expect(parsed.DATABASE_URL).toContain(":5433/cafeteria_dev");
    expect(parsed.TEST_DATABASE_URL).toContain(":5434/cafeteria_test");
  });

  it("rejects missing or non-postgres DATABASE_URL", () => {
    expect(() => parseServerEnv({ DATABASE_URL: "" })).toThrow();
    expect(() => parseServerEnv({ DATABASE_URL: "mysql://user:pass@localhost/db" })).toThrow();
  });
});

describe("getTestDatabaseUrl", () => {
  it("requires TEST_DATABASE_URL and rejects sharing DATABASE_URL", () => {
    expect(() => getTestDatabaseUrl({})).toThrow();
    expect(() =>
      getTestDatabaseUrl({
        DATABASE_URL: "postgresql://cafeteria:pass@127.0.0.1:5433/cafeteria_dev",
        TEST_DATABASE_URL: "postgresql://cafeteria:pass@127.0.0.1:5433/cafeteria_dev",
      }),
    ).toThrow("distinct from DATABASE_URL");

    expect(
      getTestDatabaseUrl({
        DATABASE_URL: "postgresql://cafeteria:pass@127.0.0.1:5433/cafeteria_dev",
        TEST_DATABASE_URL: "postgresql://cafeteria:pass@127.0.0.1:5434/cafeteria_test",
      }),
    ).toContain(":5434/cafeteria_test");
  });
});
