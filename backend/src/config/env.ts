import { z } from "zod";

const postgresUrlSchema = z
  .string()
  .trim()
  .min(1, "Database URL is required")
  .refine(
    (value) => value.startsWith("postgresql://") || value.startsWith("postgres://"),
    "Must be a valid PostgreSQL connection string",
  );

const trustProxySchema = z
  .string()
  .trim()
  .optional()
  .transform((value): boolean | number => {
    if (!value || value.toLowerCase() === "false" || value === "0") {
      return false;
    }
    if (value.toLowerCase() === "true") {
      return true;
    }
    const parsed = Number.parseInt(value, 10);
    if (Number.isInteger(parsed) && parsed > 0) {
      return parsed;
    }
    return false;
  });

const serverEnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  HOST: z.string().trim().min(1).default("127.0.0.1"),
  TRUST_PROXY: trustProxySchema,
  DATABASE_URL: postgresUrlSchema,
  TEST_DATABASE_URL: postgresUrlSchema.optional(),
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

/** Parses and validates server environment variables using Zod. */
export function parseServerEnv(rawEnv: Record<string, string | undefined>): ServerEnv {
  return serverEnvSchema.parse({
    NODE_ENV: rawEnv.NODE_ENV,
    PORT: rawEnv.PORT === "" ? undefined : rawEnv.PORT,
    HOST: rawEnv.HOST === "" ? undefined : rawEnv.HOST,
    TRUST_PROXY: rawEnv.TRUST_PROXY,
    DATABASE_URL: rawEnv.DATABASE_URL,
    TEST_DATABASE_URL: rawEnv.TEST_DATABASE_URL === "" ? undefined : rawEnv.TEST_DATABASE_URL,
  });
}

let cachedEnv: ServerEnv | null = null;

/** Returns validated server environment variables, caching after first parse. */
export function getServerEnv(): ServerEnv {
  if (!cachedEnv) {
    cachedEnv = parseServerEnv(process.env);
  }
  return cachedEnv;
}

/** Clears cached server env (for unit tests only). */
export function resetEnvCacheForTests(): void {
  cachedEnv = null;
}

/**
 * Returns the dedicated PostgreSQL test database URL and refuses to share
 * the development DATABASE_URL so tests never mutate development data.
 */
export function getTestDatabaseUrl(
  rawEnv: Record<string, string | undefined> = process.env,
): string {
  const testUrl = postgresUrlSchema.parse(rawEnv.TEST_DATABASE_URL);
  if (rawEnv.DATABASE_URL && rawEnv.DATABASE_URL.trim() === testUrl) {
    throw new Error("TEST_DATABASE_URL must be distinct from DATABASE_URL");
  }
  return testUrl;
}
