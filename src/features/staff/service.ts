import type { MembershipRole, PrismaClient } from "@/generated/prisma/client";
import type { AuthContext } from "@/lib/auth-guard";
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from "@/lib/errors";
import { hashPassword } from "@/lib/password";
import { hasPermission } from "@/lib/permissions";
import {
  countActiveOwnersInCafeteria,
  createStaffUserWithMembership,
  findCafeteriaAccount,
  listCafeteriaAccounts,
  updateUserActiveAndRevokeSessions,
  type CafeteriaAccountRow,
} from "@/features/staff/repository";
import {
  createStaffSchema,
  staffUserIdSchema,
  type CreateStaffInput,
} from "@/features/staff/schema";

export interface StaffAccountDto {
  userId: string;
  fullName: string;
  email: string;
  role: MembershipRole;
  isActive: boolean;
  createdAt: Date;
}

function toStaffAccountDto(row: CafeteriaAccountRow): StaffAccountDto {
  return {
    userId: row.user.id,
    fullName: row.user.fullName,
    email: row.user.email,
    role: row.role,
    isActive: row.user.isActive,
    createdAt: row.createdAt,
  };
}

/** Lists all OWNER and STAFF accounts in the caller's cafeteria (FR-AUTH-06). */
export async function listStaffAccounts(
  client: PrismaClient,
  ctx: AuthContext,
): Promise<StaffAccountDto[]> {
  if (!hasPermission(ctx.role, "staff:manage")) {
    throw new ForbiddenError();
  }

  const rows = await listCafeteriaAccounts(client, ctx.cafeteria.id);
  return rows.map(toStaffAccountDto);
}

/** Creates a new active STAFF account scoped to the caller's cafeteria (FR-AUTH-06). */
export async function createStaffAccount(
  client: PrismaClient,
  ctx: AuthContext,
  input: CreateStaffInput,
): Promise<StaffAccountDto> {
  if (!hasPermission(ctx.role, "staff:manage")) {
    throw new ForbiddenError();
  }

  const parsed = createStaffSchema.safeParse(input);
  if (!parsed.success) {
    throw new ValidationError(parsed.error.issues[0]?.message ?? "Invalid staff account details.");
  }

  const passwordHash = await hashPassword(parsed.data.password);

  const created = await createStaffUserWithMembership(client, {
    cafeteriaId: ctx.cafeteria.id,
    fullName: parsed.data.fullName,
    email: parsed.data.email,
    passwordHash,
    role: "STAFF",
  });

  return toStaffAccountDto(created);
}

/**
 * Deactivates a staff account in the caller's cafeteria and ends all of their
 * active sessions. Owners cannot deactivate themselves or the last active owner.
 */
export async function deactivateStaffAccount(
  client: PrismaClient,
  ctx: AuthContext,
  targetUserId: string,
): Promise<StaffAccountDto> {
  if (!hasPermission(ctx.role, "staff:manage")) {
    throw new ForbiddenError();
  }

  const parsedId = staffUserIdSchema.safeParse(targetUserId);
  if (!parsedId.success) {
    throw new ValidationError("Invalid staff user ID.");
  }

  if (parsedId.data === ctx.user.id) {
    throw new ConflictError("You cannot deactivate your own owner account.");
  }

  const target = await findCafeteriaAccount(client, ctx.cafeteria.id, parsedId.data);
  if (!target) {
    throw new NotFoundError();
  }

  if (target.role === "OWNER" && target.user.isActive) {
    const activeOwners = await countActiveOwnersInCafeteria(client, ctx.cafeteria.id);
    if (activeOwners <= 1) {
      throw new ConflictError("Cannot deactivate the last active owner.");
    }
  }

  if (!target.user.isActive) {
    return toStaffAccountDto(target);
  }

  const updated = await updateUserActiveAndRevokeSessions(client, {
    cafeteriaId: ctx.cafeteria.id,
    userId: target.user.id,
    isActive: false,
  });

  return toStaffAccountDto(updated);
}

/** Reactivates a deactivated staff account in the caller's cafeteria (FR-AUTH-06). */
export async function reactivateStaffAccount(
  client: PrismaClient,
  ctx: AuthContext,
  targetUserId: string,
): Promise<StaffAccountDto> {
  if (!hasPermission(ctx.role, "staff:manage")) {
    throw new ForbiddenError();
  }

  const parsedId = staffUserIdSchema.safeParse(targetUserId);
  if (!parsedId.success) {
    throw new ValidationError("Invalid staff user ID.");
  }

  const target = await findCafeteriaAccount(client, ctx.cafeteria.id, parsedId.data);
  if (!target) {
    throw new NotFoundError();
  }

  if (target.user.isActive) {
    return toStaffAccountDto(target);
  }

  const updated = await updateUserActiveAndRevokeSessions(client, {
    cafeteriaId: ctx.cafeteria.id,
    userId: target.user.id,
    isActive: true,
  });

  return toStaffAccountDto(updated);
}
