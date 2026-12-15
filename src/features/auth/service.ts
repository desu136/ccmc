import { createHash, randomBytes } from "node:crypto";
import type { MembershipRole, PrismaClient } from "@/generated/prisma/client";
import { hashPassword, verifyPassword } from "@/lib/password";
import { loginRateLimiter, type LoginRateLimiter } from "@/features/auth/rate-limit";
import {
  createSessionRecord,
  deleteSessionByTokenHash,
  findSessionByTokenHash,
  findUserForLoginByEmail,
} from "@/features/auth/repository";
import { loginSchema } from "@/features/auth/schema";

const SESSION_TTL_MS = 12 * 60 * 60 * 1000;
const INVALID_CREDENTIALS_MESSAGE = "Invalid email or password.";
const RATE_LIMITED_MESSAGE = "Too many sign-in attempts. Please wait a few minutes and try again.";

let cachedDummyHash: string | null = null;
function getDummyPasswordHash(): string {
  if (!cachedDummyHash) {
    cachedDummyHash = hashPassword("dummy-password-for-timing-normalization");
  }
  return cachedDummyHash;
}

/** Hashes a raw session token with SHA-256 before database storage or lookup. */
export function hashSessionToken(rawToken: string): string {
  return createHash("sha256").update(rawToken).digest("hex");
}

export interface AuthenticatedSession {
  sessionId: string;
  userId: string;
  fullName: string;
  email: string;
  role: MembershipRole;
  cafeteriaId: string;
  cafeteriaName: string;
  cafeteriaTimezone: string;
  cafeteriaCurrencyCode: string;
}

export type LoginResult =
  | {
      ok: true;
      token: string;
      expiresAt: Date;
      userId: string;
      role: MembershipRole;
      cafeteriaId: string;
    }
  | {
      ok: false;
      status: 400 | 401 | 429;
      message: string;
    };

/**
 * Authenticates an active user with a cafeteria membership, enforces login rate limits,
 * and creates a server-side hashed session.
 */
export async function loginWithPassword(
  client: PrismaClient,
  input: { email: string; password: string; clientIp: string },
  options: { now?: Date; rateLimiter?: LoginRateLimiter } = {},
): Promise<LoginResult> {
  const parsed = loginSchema.safeParse({
    email: input.email,
    password: input.password,
  });

  if (!parsed.success) {
    return {
      ok: false,
      status: 400,
      message: parsed.error.issues[0]?.message ?? INVALID_CREDENTIALS_MESSAGE,
    };
  }

  const now = options.now ?? new Date();
  const limiter = options.rateLimiter ?? loginRateLimiter;
  const { email, password } = parsed.data;

  if (limiter.isBlocked(input.clientIp, email, now.getTime())) {
    return {
      ok: false,
      status: 429,
      message: RATE_LIMITED_MESSAGE,
    };
  }

  const user = await findUserForLoginByEmail(client, email);
  const hashToVerify = user ? user.passwordHash : getDummyPasswordHash();
  const passwordMatches = verifyPassword(password, hashToVerify);

  if (!user || !passwordMatches || !user.isActive || user.memberships.length !== 1) {
    limiter.recordFailure(input.clientIp, email, now.getTime());
    return {
      ok: false,
      status: 401,
      message: INVALID_CREDENTIALS_MESSAGE,
    };
  }

  const membership = user.memberships[0]!;
  limiter.recordSuccess(input.clientIp, email);

  const token = randomBytes(32).toString("base64url");
  const tokenHash = hashSessionToken(token);
  const expiresAt = new Date(now.getTime() + SESSION_TTL_MS);

  await createSessionRecord(client, {
    cafeteriaId: membership.cafeteriaId,
    userId: user.id,
    tokenHash,
    expiresAt,
  });

  return {
    ok: true,
    token,
    expiresAt,
    userId: user.id,
    role: membership.role,
    cafeteriaId: membership.cafeteriaId,
  };
}

/**
 * Validates a raw session token against the `sessions` table, verifying expiry
 * and active user status. Cleans up expired or inactive-user sessions.
 */
export async function authenticateSessionToken(
  client: PrismaClient,
  rawToken: string | undefined,
  now: Date = new Date(),
): Promise<AuthenticatedSession | null> {
  if (!rawToken || rawToken.trim().length === 0) {
    return null;
  }

  const tokenHash = hashSessionToken(rawToken);
  const session = await findSessionByTokenHash(client, tokenHash);

  if (!session) {
    return null;
  }

  if (session.expiresAt <= now || !session.membership.user.isActive) {
    await deleteSessionByTokenHash(client, tokenHash);
    return null;
  }

  return {
    sessionId: session.id,
    userId: session.userId,
    fullName: session.membership.user.fullName,
    email: session.membership.user.email,
    role: session.membership.role,
    cafeteriaId: session.cafeteriaId,
    cafeteriaName: session.membership.cafeteria.name,
    cafeteriaTimezone: session.membership.cafeteria.timezone,
    cafeteriaCurrencyCode: session.membership.cafeteria.currencyCode,
  };
}

/** Invalidates the server-side session associated with the provided raw token. */
export async function logoutBySessionToken(
  client: PrismaClient,
  rawToken: string | undefined,
): Promise<void> {
  if (!rawToken || rawToken.trim().length === 0) {
    return;
  }
  await deleteSessionByTokenHash(client, hashSessionToken(rawToken));
}
