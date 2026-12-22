import type { MembershipRole } from "@cafeteria/contracts";
import type { PrismaClient } from "../../generated/prisma/client.js";

export interface UserLoginRecord {
  id: string;
  fullName: string;
  email: string;
  passwordHash: string;
  isActive: boolean;
  memberships: Array<{
    cafeteriaId: string;
    role: MembershipRole;
  }>;
}

export interface SessionRecordWithMembership {
  id: string;
  cafeteriaId: string;
  userId: string;
  expiresAt: Date;
  membership: {
    role: MembershipRole;
    user: {
      id: string;
      fullName: string;
      email: string;
      isActive: boolean;
    };
    cafeteria: {
      id: string;
      name: string;
      timezone: string;
      currencyCode: string;
    };
  };
}

/** Finds a user and their cafeteria memberships by normalized lowercase email. */
export async function findUserForLoginByEmail(
  client: PrismaClient,
  normalizedEmail: string,
): Promise<UserLoginRecord | null> {
  return client.user.findFirst({
    where: {
      email: {
        equals: normalizedEmail,
        mode: "insensitive",
      },
    },
    select: {
      id: true,
      fullName: true,
      email: true,
      passwordHash: true,
      isActive: true,
      memberships: {
        select: {
          cafeteriaId: true,
          role: true,
        },
      },
    },
  });
}

/** Persists a hashed server-side session bound to a single cafeteria membership. */
export async function createSessionRecord(
  client: PrismaClient,
  data: {
    cafeteriaId: string;
    userId: string;
    tokenHash: string;
    expiresAt: Date;
  },
): Promise<{ id: string; expiresAt: Date }> {
  return client.session.create({
    data,
    select: {
      id: true,
      expiresAt: true,
    },
  });
}

/** Looks up a session by token hash along with its user, membership role, and cafeteria. */
export async function findSessionByTokenHash(
  client: PrismaClient,
  tokenHash: string,
): Promise<SessionRecordWithMembership | null> {
  return client.session.findUnique({
    where: { tokenHash },
    select: {
      id: true,
      cafeteriaId: true,
      userId: true,
      expiresAt: true,
      membership: {
        select: {
          role: true,
          user: {
            select: {
              id: true,
              fullName: true,
              email: true,
              isActive: true,
            },
          },
          cafeteria: {
            select: {
              id: true,
              name: true,
              timezone: true,
              currencyCode: true,
            },
          },
        },
      },
    },
  });
}

/** Deletes a single session by its token hash (logout / expiry cleanup). */
export async function deleteSessionByTokenHash(
  client: PrismaClient,
  tokenHash: string,
): Promise<void> {
  await client.session.deleteMany({
    where: { tokenHash },
  });
}

/** Revokes all active sessions for a user (used on user deactivation). */
export async function deleteSessionsForUser(client: PrismaClient, userId: string): Promise<void> {
  await client.session.deleteMany({
    where: { userId },
  });
}
