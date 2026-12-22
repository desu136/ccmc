import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createDatabaseHandle, type DatabaseHandle } from "../../src/db/prisma.js";
import { getTestDatabaseUrl } from "../../src/config/env.js";

describe("PostgreSQL test database connection", () => {
  let handle: DatabaseHandle;

  beforeAll(() => {
    handle = createDatabaseHandle(getTestDatabaseUrl());
  });

  afterAll(async () => {
    if (handle) {
      await handle.disconnect();
    }
  });

  it("connects to the dedicated test database and executes a query", async () => {
    const rows = await handle.client.$queryRaw<
      Array<{ db_name: string; ok: number }>
    >`SELECT current_database() AS db_name, 1 AS ok`;

    expect(rows).toHaveLength(1);
    expect(rows[0]?.ok).toBe(1);
    expect(rows[0]?.db_name).toBe("cafeteria_test");
  });

  it("reports PostgreSQL 17 server version", async () => {
    const rows = await handle.client.$queryRaw<
      Array<{ version_num: string }>
    >`SELECT current_setting('server_version_num') AS version_num`;

    const versionNum = Number.parseInt(rows[0]?.version_num ?? "0", 10);
    expect(versionNum).toBeGreaterThanOrEqual(170000);
    expect(versionNum).toBeLessThan(180000);
  });
});
