import type { PrismaClient } from "../../generated/prisma/client.js";
import type { AuthContext } from "../../middleware/auth.js";
import { NotFoundError } from "../../lib/errors.js";

const OWNER_PROFILE_SELECT = {
  id: true,
  fullName: true,
  email: true,
  phone: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
} as const;

/** Loads the authenticated owner's own profile (never selects passwordHash). */
export async function findOwnerProfileById(client: PrismaClient, ctx: AuthContext) {
  const user = await client.user.findUnique({
    where: { id: ctx.user.id },
    select: OWNER_PROFILE_SELECT,
  });

  if (!user) {
    throw new NotFoundError("Account not found.");
  }

  return user;
}

/** Checks if another user already owns the given email (case-insensitive). */
export async function findOtherUserByEmail(
  client: PrismaClient,
  email: string,
  excludeUserId: string,
) {
  return client.user.findFirst({
    where: {
      email: { equals: email, mode: "insensitive" },
      id: { not: excludeUserId },
    },
    select: { id: true },
  });
}

/** Updates only the authenticated owner's fullName, email, and optional phone. */
export async function updateOwnerProfileById(
  client: PrismaClient,
  ctx: AuthContext,
  data: { fullName: string; email: string; phone: string | null },
) {
  return client.user.update({
    where: { id: ctx.user.id },
    data: {
      fullName: data.fullName,
      email: data.email,
      phone: data.phone,
    },
    select: OWNER_PROFILE_SELECT,
  });
}

/** Loads the authenticated owner's password hash strictly for server-side verification. */
export async function findOwnerPasswordHashById(client: PrismaClient, ctx: AuthContext) {
  const user = await client.user.findUnique({
    where: { id: ctx.user.id },
    select: {
      id: true,
      passwordHash: true,
    },
  });

  if (!user) {
    throw new NotFoundError("Account not found.");
  }

  return user;
}

/**
 * Updates the owner's password hash and revokes all other active sessions
 * for the same user inside a single atomic transaction.
 */
export async function updatePasswordAndRevokeOtherSessions(
  client: PrismaClient,
  ctx: AuthContext,
  newPasswordHash: string,
): Promise<{ revokedSessionsCount: number }> {
  return client.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: ctx.user.id },
      data: { passwordHash: newPasswordHash },
      select: { id: true },
    });

    const deleted = await tx.session.deleteMany({
      where: {
        userId: ctx.user.id,
        id: { not: ctx.sessionId },
      },
    });

    return { revokedSessionsCount: deleted.count };
  });
}
