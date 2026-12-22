import type { MembershipRole, PrismaClient } from "@/generated/prisma/client";
import type { AuthContext } from "@/lib/auth-guard";
import { ConflictError, ForbiddenError, ValidationError } from "@/lib/errors";
import { hashPassword, verifyPassword } from "@/lib/password";
import { hasPermission } from "@/lib/permissions";
import {
  findOtherUserByEmail,
  findOwnerPasswordHashById,
  findOwnerProfileById,
  updateOwnerProfileById,
  updatePasswordAndRevokeOtherSessions,
} from "@/features/account/repository";
import { changePasswordSchema, updateProfileSchema } from "@/features/account/schema";

export interface OwnerProfileDto {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  role: MembershipRole;
  cafeteriaName: string;
  createdAt: Date;
  updatedAt: Date;
}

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
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

/**
 * Updates only the authenticated owner's personal details (`fullName`, `email`, `phone`).
 * Cannot change role, active status, student balances, or transactions.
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
    createdAt: updated.createdAt,
    updatedAt: updated.updatedAt,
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
