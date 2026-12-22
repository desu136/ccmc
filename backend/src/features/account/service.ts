import {
  changePasswordSchema,
  updateProfileSchema,
  type OwnerProfileDto,
} from "@cafeteria/contracts";
import type { PrismaClient } from "../../generated/prisma/client.js";
import type { AuthContext } from "../../middleware/auth.js";
import { ConflictError, ForbiddenError, ValidationError } from "../../lib/errors.js";
import { hashPassword, verifyPassword } from "../../lib/password.js";
import { hasPermission } from "../../lib/permissions.js";
import {
  findOtherUserByEmail,
  findOwnerPasswordHashById,
  findOwnerProfileById,
  updateOwnerProfileById,
  updatePasswordAndRevokeOtherSessions,
} from "./repository.js";

function assertAccountPermission(ctx: AuthContext): void {
  if (!hasPermission(ctx.role, "account:manage")) {
    throw new ForbiddenError();
  }
}

function isUniqueConstraintError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: unknown }).code === "P2002"
  );
}

/** Returns the authenticated owner's own profile (never includes passwordHash). */
export async function getOwnerProfile(
  client: PrismaClient,
  ctx: AuthContext,
): Promise<OwnerProfileDto> {
  assertAccountPermission(ctx);
  const user = await findOwnerProfileById(client, ctx);

  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    phone: user.phone,
    role: ctx.role,
    cafeteriaName: ctx.cafeteria.name,
    createdAt: user.createdAt.toISOString(),
    updatedAt: user.updatedAt.toISOString(),
  };
}

/**
 * Updates only the authenticated owner's personal details (`fullName`, `email`, `phone`).
 */
export async function updateOwnerProfile(
  client: PrismaClient,
  ctx: AuthContext,
  input: { fullName: string; email: string; phone?: string },
): Promise<OwnerProfileDto> {
  assertAccountPermission(ctx);

  const parsed = updateProfileSchema.safeParse(input);
  if (!parsed.success) {
    throw new ValidationError(parsed.error.issues[0]?.message ?? "Invalid profile details.");
  }

  const existing = await findOtherUserByEmail(client, parsed.data.email, ctx.user.id);
  if (existing) {
    throw new ConflictError("That email address is already in use.");
  }

  let updated;
  try {
    updated = await updateOwnerProfileById(client, ctx, parsed.data);
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      throw new ConflictError("That email address is already in use.");
    }
    throw error;
  }

  return {
    id: updated.id,
    fullName: updated.fullName,
    email: updated.email,
    phone: updated.phone,
    role: ctx.role,
    cafeteriaName: ctx.cafeteria.name,
    createdAt: updated.createdAt.toISOString(),
    updatedAt: updated.updatedAt.toISOString(),
  };
}

/**
 * Changes the authenticated owner's password after verifying the current password.
 * Revokes all other active sessions for this user while preserving the current session.
 */
export async function changeOwnerPassword(
  client: PrismaClient,
  ctx: AuthContext,
  input: { currentPassword: string; newPassword: string; confirmPassword: string },
): Promise<{ ok: true; revokedOtherSessions: number }> {
  assertAccountPermission(ctx);

  const parsed = changePasswordSchema.safeParse(input);
  if (!parsed.success) {
    throw new ValidationError(parsed.error.issues[0]?.message ?? "Invalid password details.");
  }

  const account = await findOwnerPasswordHashById(client, ctx);
  const matches = await verifyPassword(parsed.data.currentPassword, account.passwordHash);
  if (!matches) {
    throw new ValidationError("Current password is incorrect.");
  }

  const newHash = await hashPassword(parsed.data.newPassword);
  const { revokedSessionsCount } = await updatePasswordAndRevokeOtherSessions(
    client,
    ctx,
    newHash,
  );

  return { ok: true, revokedOtherSessions: revokedSessionsCount };
}
