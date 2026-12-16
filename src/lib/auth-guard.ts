import { redirect } from "next/navigation";
import type { MembershipRole, PrismaClient } from "@/generated/prisma/client";
import { authenticateSessionToken } from "@/features/auth/service";
import { getDb } from "@/lib/db";
import { ForbiddenError, UnauthenticatedError } from "@/lib/errors";
import { hasPermission, type Permission } from "@/lib/permissions";
import { getSessionTokenFromCookies } from "@/lib/session";

export interface AuthContext {
  sessionId: string;
  user: {
    id: string;
    fullName: string;
    email: string;
  };
  cafeteria: {
    id: string;
    name: string;
    timezone: string;
    currencyCode: string;
  };
  role: MembershipRole;
}

/**
 * Core server authorization guard: verifies a valid, non-expired session for an
 * active user with a cafeteria membership, then enforces `requiredPermission`.
 */
export async function requireAuth(
  client: PrismaClient,
  rawToken: string | undefined,
  requiredPermission?: Permission,
  now: Date = new Date(),
): Promise<AuthContext> {
  const session = await authenticateSessionToken(client, rawToken, now);
  if (!session) {
    throw new UnauthenticatedError();
  }

  if (requiredPermission && !hasPermission(session.role, requiredPermission)) {
    throw new ForbiddenError();
  }

  return {
    sessionId: session.sessionId,
    user: {
      id: session.userId,
      fullName: session.fullName,
      email: session.email,
    },
    cafeteria: {
      id: session.cafeteriaId,
      name: session.cafeteriaName,
      timezone: session.cafeteriaTimezone,
      currencyCode: session.cafeteriaCurrencyCode,
    },
    role: session.role,
  };
}

/** Route Handler / Server Action guard using the request session cookie. */
export async function requireApiSession(requiredPermission?: Permission): Promise<AuthContext> {
  const rawToken = await getSessionTokenFromCookies();
  return requireAuth(getDb(), rawToken, requiredPermission);
}

/** Server Component page guard; redirects unauthenticated visitors to `/login`. */
export async function requirePageSession(requiredPermission?: Permission): Promise<AuthContext> {
  const rawToken = await getSessionTokenFromCookies();
  try {
    return await requireAuth(getDb(), rawToken, requiredPermission);
  } catch (error) {
    if (error instanceof UnauthenticatedError) {
      redirect("/login");
    }
    throw error;
  }
}
