import { Prisma, type MembershipRole, type PrismaClient } from "@/generated/prisma/client";
import { ConflictError } from "@/lib/errors";

type DbClient = PrismaClient | Prisma.TransactionClient;

const MEMBERSHIP_SELECT = {
  role: true,
  createdAt: true,
  user: {
    select: {
      id: true,
      fullName: true,
      email: true,
      isActive: true,
    },
  },
} as const satisfies Prisma.CafeteriaMembershipSelect;

export type CafeteriaAccountRow = Prisma.CafeteriaMembershipGetPayload<{
  select: typeof MEMBERSHIP_SELECT;
}>;

/** Lists all OWNER and STAFF accounts belonging to the given cafeteria. */
export async function listCafeteriaAccounts(
  client: DbClient,
  cafeteriaId: string,
): Promise<CafeteriaAccountRow[]> {
  return client.cafeteriaMembership.findMany({
    where: { cafeteriaId },
    orderBy: [{ role: "asc" }, { createdAt: "asc" }],
    select: MEMBERSHIP_SELECT,
  });
}

/** Finds a single cafeteria-scoped membership by userId. */
export async function findCafeteriaAccount(
  client: DbClient,
  cafeteriaId: string,
  userId: string,
): Promise<CafeteriaAccountRow | null> {
  return client.cafeteriaMembership.findUnique({
    where: {
      cafeteriaId_userId: {
        cafeteriaId,
        userId,
      },
    },
    select: MEMBERSHIP_SELECT,
  });
}

/** Counts active OWNER memberships in the cafeteria to prevent owner lockout. */
export async function countActiveOwnersInCafeteria(
  client: DbClient,
  cafeteriaId: string,
): Promise<number> {
  return client.cafeteriaMembership.count({
    where: {
      cafeteriaId,
      role: "OWNER",
      user: { isActive: true },
    },
  });
}

/** Creates a new active STAFF user and membership in the cafeteria. */
export async function createStaffUserWithMembership(
  client: PrismaClient,
  params: {
    cafeteriaId: string;
    fullName: string;
    email: string;
    passwordHash: string;
    role?: MembershipRole;
  },
): Promise<CafeteriaAccountRow> {
  try {
    return await client.$transaction(async (tx) => {
      const existing = await tx.user.findFirst({
        where: {
          email: {
            equals: params.email,
            mode: "insensitive",
          },
        },
        select: { id: true },
      });

      if (existing) {
        throw new ConflictError("An account with this email already exists.");
      }

      const user = await tx.user.create({
        data: {
          fullName: params.fullName,
          email: params.email,
          passwordHash: params.passwordHash,
          isActive: true,
        },
        select: { id: true },
      });

      return tx.cafeteriaMembership.create({
        data: {
          cafeteriaId: params.cafeteriaId,
          userId: user.id,
          role: params.role ?? "STAFF",
        },
        select: MEMBERSHIP_SELECT,
      });
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      throw new ConflictError("An account with this email already exists.");
    }
    throw error;
  }
}

/**
 * Updates `users.is_active` and, when deactivating, deletes all active sessions
 * for that user so they are signed out immediately.
 */
export async function updateUserActiveAndRevokeSessions(
  client: PrismaClient,
  params: {
    cafeteriaId: string;
    userId: string;
    isActive: boolean;
  },
): Promise<CafeteriaAccountRow> {
  return client.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: params.userId },
      data: { isActive: params.isActive },
    });

    if (!params.isActive) {
      await tx.session.deleteMany({
        where: { userId: params.userId },
      });
    }

    const updated = await findCafeteriaAccount(tx, params.cafeteriaId, params.userId);
    if (!updated) {
      throw new Error("Updated cafeteria account disappeared inside transaction.");
    }
    return updated;
  });
}
