import { Pool } from "pg";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client.js";
import { getServerEnv } from "../config/env.js";

export interface DatabaseHandle {
  client: PrismaClient;
  pool: Pool;
  disconnect: () => Promise<void>;
}

/** Creates an isolated PrismaClient + pg.Pool pair for a given connection string. */
export function createDatabaseHandle(connectionString: string): DatabaseHandle {
  const pool = new Pool({
    connectionString,
    max: 25,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 5_000,
  });
  const adapter = new PrismaPg(pool);
  const client = new PrismaClient({ adapter });

  return {
    client,
    pool,
    disconnect: async () => {
      await client.$disconnect();
      await pool.end();
    },
  };
}

const globalForPrisma = globalThis as unknown as {
  __cafeteriaDbHandle?: DatabaseHandle;
};

/**
 * Returns the lazily initialized application PrismaClient singleton.
 * Lazy initialization prevents module-load failures during build steps
 * that do not touch the database.
 */
export function getDb(): PrismaClient {
  const existing = globalForPrisma.__cafeteriaDbHandle;
  if (!existing || !("balanceTransaction" in existing.client)) {
    if (existing) {
      void existing.disconnect();
    }
    const { DATABASE_URL } = getServerEnv();
    globalForPrisma.__cafeteriaDbHandle = createDatabaseHandle(DATABASE_URL);
  }
  return globalForPrisma.__cafeteriaDbHandle!.client;
}
