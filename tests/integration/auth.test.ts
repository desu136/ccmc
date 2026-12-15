import "dotenv/config";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { seedDatabase } from "../../prisma/seed-lib";
import { createDatabaseHandle, type DatabaseHandle } from "@/lib/db";
import { getTestDatabaseUrl } from "@/lib/env";
import { hashPassword } from "@/lib/password";
import { LoginRateLimiter } from "@/features/auth/rate-limit";
import {
  authenticateSessionToken,
  hashSessionToken,
  loginWithPassword,
  logoutBySessionToken,
} from "@/features/auth/service";

describe("Authentication service (PostgreSQL integration)", () => {
  let handle: DatabaseHandle;
  let ownerEmail: string;
  let ownerId: string;
  const ownerPassword = "OwnerPassword123!";

  beforeAll(() => {
    handle = createDatabaseHandle(getTestDatabaseUrl());
  });

  beforeEach(async () => {
    await handle.client.$executeRawUnsafe(
      `TRUNCATE TABLE meal_records, payments, contract_meals, contracts, students, sessions, cafeteria_memberships, users, cafeterias, meal_types RESTART IDENTITY CASCADE`,
    );

    const seeded = await seedDatabase(handle.client, {
      cafeteriaName: "Auth Test Cafeteria",
      ownerName: "Auth Owner",
      ownerEmail: "owner@authtest.local",
      ownerPassword,
    });
    ownerEmail = seeded.owner.email;
    ownerId = seeded.owner.id;
  });

  afterAll(async () => {
    await handle.disconnect();
  });

  it("authenticates an active user, stores only a hashed session token, and invalidates on logout", async () => {
    const limiter = new LoginRateLimiter();
    const loginResult = await loginWithPassword(
      handle.client,
      { email: "  OWNER@AUTHTEST.LOCAL ", password: ownerPassword, clientIp: "198.51.100.1" },
      { rateLimiter: limiter },
    );

    expect(loginResult.ok).toBe(true);
    if (!loginResult.ok) return;

    // Session row stores SHA-256 hash, never raw token
    const storedSessions = await handle.client.session.findMany();
    expect(storedSessions).toHaveLength(1);
    expect(storedSessions[0]?.tokenHash).toBe(hashSessionToken(loginResult.token));
    expect(storedSessions[0]?.tokenHash).not.toBe(loginResult.token);

    // Valid session authenticates
    const activeSession = await authenticateSessionToken(handle.client, loginResult.token);
    expect(activeSession).not.toBeNull();
    expect(activeSession?.email).toBe(ownerEmail);
    expect(activeSession?.role).toBe("OWNER");

    // Logout invalidates the session; reusing token fails
    await logoutBySessionToken(handle.client, loginResult.token);
    const reusedAfterLogout = await authenticateSessionToken(handle.client, loginResult.token);
    expect(reusedAfterLogout).toBeNull();
  });

  it("returns the same general error for wrong password, unknown email, inactive user, and no membership", async () => {
    const limiter = new LoginRateLimiter();

    const wrongPassword = await loginWithPassword(
      handle.client,
      { email: ownerEmail, password: "WrongPassword123!", clientIp: "198.51.100.2" },
      { rateLimiter: limiter },
    );

    const unknownEmail = await loginWithPassword(
      handle.client,
      { email: "nobody@authtest.local", password: ownerPassword, clientIp: "198.51.100.3" },
      { rateLimiter: limiter },
    );

    await handle.client.user.create({
      data: {
        fullName: "Inactive Staff",
        email: "inactive@authtest.local",
        passwordHash: hashPassword(ownerPassword),
        isActive: false,
      },
    });
    const inactiveUser = await loginWithPassword(
      handle.client,
      { email: "inactive@authtest.local", password: ownerPassword, clientIp: "198.51.100.4" },
      { rateLimiter: limiter },
    );

    await handle.client.user.create({
      data: {
        fullName: "No Membership User",
        email: "nomember@authtest.local",
        passwordHash: hashPassword(ownerPassword),
        isActive: true,
      },
    });
    const noMembership = await loginWithPassword(
      handle.client,
      { email: "nomember@authtest.local", password: ownerPassword, clientIp: "198.51.100.5" },
      { rateLimiter: limiter },
    );

    for (const res of [wrongPassword, unknownEmail, inactiveUser, noMembership]) {
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.status).toBe(401);
        expect(res.message).toBe("Invalid email or password.");
      }
    }
  });

  it("rejects expired sessions and sessions whose user was deactivated after login", async () => {
    const limiter = new LoginRateLimiter();
    const now = new Date("2026-12-15T10:00:00.000Z");

    const loginResult = await loginWithPassword(
      handle.client,
      { email: ownerEmail, password: ownerPassword, clientIp: "198.51.100.6" },
      { now, rateLimiter: limiter },
    );
    expect(loginResult.ok).toBe(true);
    if (!loginResult.ok) return;

    // Expired 13 hours later
    const expiredCheck = await authenticateSessionToken(
      handle.client,
      loginResult.token,
      new Date("2026-12-15T23:00:00.000Z"),
    );
    expect(expiredCheck).toBeNull();

    // New login, then deactivate user
    const loginAgain = await loginWithPassword(
      handle.client,
      { email: ownerEmail, password: ownerPassword, clientIp: "198.51.100.6" },
      { now, rateLimiter: limiter },
    );
    expect(loginAgain.ok).toBe(true);
    if (!loginAgain.ok) return;

    await handle.client.user.update({
      where: { id: ownerId },
      data: { isActive: false },
    });

    const deactivatedCheck = await authenticateSessionToken(handle.client, loginAgain.token, now);
    expect(deactivatedCheck).toBeNull();
  });

  it("rate limits repeated failed login attempts", async () => {
    const limiter = new LoginRateLimiter();
    const now = new Date("2026-12-15T10:00:00.000Z");

    for (let i = 0; i < 5; i += 1) {
      const attempt = await loginWithPassword(
        handle.client,
        { email: ownerEmail, password: "WrongPassword!", clientIp: "198.51.100.7" },
        { now, rateLimiter: limiter },
      );
      expect(attempt.ok).toBe(false);
      if (!attempt.ok) expect(attempt.status).toBe(401);
    }

    const blocked = await loginWithPassword(
      handle.client,
      { email: ownerEmail, password: ownerPassword, clientIp: "198.51.100.7" },
      { now, rateLimiter: limiter },
    );
    expect(blocked.ok).toBe(false);
    if (!blocked.ok) {
      expect(blocked.status).toBe(429);
    }
  });
});
