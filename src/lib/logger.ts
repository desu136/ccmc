const REDACTED_KEYS = new Set([
  "password",
  "passwordhash",
  "token",
  "sessiontoken",
  "tokenhash",
  "cookie",
  "authorization",
  "secret",
  "databaseurl",
  "database_url",
  "test_database_url",
  "email",
  "phone",
  "fullname",
  "stack",
]);

function sanitizeValue(key: string, value: unknown): unknown {
  if (REDACTED_KEYS.has(key.toLowerCase())) {
    return "[REDACTED]";
  }
  if (typeof value === "string") {
    // Strip PostgreSQL connection strings if they appear in a message
    return value.replace(/postgres(?:ql)?:\/\/[^\s"']+/gi, "[REDACTED_DB_URL]");
  }
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeValue(key, item));
  }
  if (value && typeof value === "object") {
    return sanitizeObject(value as Record<string, unknown>);
  }
  return value;
}

export function sanitizeObject(input: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(input)) {
    out[key] = sanitizeValue(key, value);
  }
  return out;
}

export function formatSafeErrorMeta(error: unknown): Record<string, unknown> {
  if (error instanceof Error) {
    const code = "code" in error && typeof error.code === "string" ? error.code : undefined;
    return sanitizeObject({
      errorName: error.name,
      ...(code ? { errorCode: code } : {}),
    });
  }
  return { errorName: "UnknownError" };
}

/**
 * Logs unexpected server errors as structured JSON without secrets, credentials,
 * stack traces, or unnecessary personal data (NFR-SEC-06, SRS 4.4).
 */
export function logServerError(
  event: string,
  error: unknown,
  context: Record<string, unknown> = {},
): void {
  const payload = {
    timestamp: new Date().toISOString(),
    level: "error",
    event,
    ...sanitizeObject(context),
    ...formatSafeErrorMeta(error),
  };
  console.error(JSON.stringify(payload));
}
