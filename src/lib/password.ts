import { argon2Sync, randomBytes, timingSafeEqual } from "node:crypto";

const ARGON2_MEMORY_KIB = 19_456; // 19 MiB (OWASP minimum for Argon2id)
const ARGON2_PASSES = 2;
const ARGON2_PARALLELISM = 1;
const ARGON2_TAG_LENGTH = 32;
const SALT_LENGTH = 16;

/**
 * Hashes a plaintext password using Argon2id via Node.js native `crypto.argon2Sync`.
 * Output format: `argon2id$m=<mem>,t=<passes>,p=<parallel>$<salt_b64>$<hash_b64>`.
 */
export function hashPassword(password: string): string {
  if (password.length < 8) {
    throw new Error("Password must be at least 8 characters");
  }
  const salt = randomBytes(SALT_LENGTH);
  const derived = argon2Sync("argon2id", {
    message: password,
    nonce: salt,
    parallelism: ARGON2_PARALLELISM,
    tagLength: ARGON2_TAG_LENGTH,
    memory: ARGON2_MEMORY_KIB,
    passes: ARGON2_PASSES,
  });

  return [
    "argon2id",
    `m=${ARGON2_MEMORY_KIB},t=${ARGON2_PASSES},p=${ARGON2_PARALLELISM}`,
    salt.toString("base64"),
    derived.toString("base64"),
  ].join("$");
}

/** Verifies a plaintext password against a stored Argon2id hash in constant time. */
export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split("$");
  if (parts.length !== 4 || parts[0] !== "argon2id") {
    return false;
  }

  const [, paramsPart, saltB64, hashB64] = parts;
  if (!paramsPart || !saltB64 || !hashB64) {
    return false;
  }

  const paramEntries = Object.fromEntries(
    paramsPart.split(",").map((pair) => {
      const [k, v] = pair.split("=");
      return [k, Number.parseInt(v ?? "", 10)];
    }),
  );

  const memory = paramEntries.m;
  const passes = paramEntries.t;
  const parallelism = paramEntries.p;
  if (
    !memory ||
    !passes ||
    !parallelism ||
    !Number.isFinite(memory) ||
    !Number.isFinite(passes) ||
    !Number.isFinite(parallelism)
  ) {
    return false;
  }

  const salt = Buffer.from(saltB64, "base64");
  const expected = Buffer.from(hashB64, "base64");
  if (salt.length === 0 || expected.length === 0) {
    return false;
  }

  const derived = argon2Sync("argon2id", {
    message: password,
    nonce: salt,
    parallelism,
    tagLength: expected.length,
    memory,
    passes,
  });

  return timingSafeEqual(derived, expected);
}
