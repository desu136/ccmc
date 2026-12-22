import type { NextFunction, Request, Response } from "express";
import type { MembershipRole } from "@cafeteria/contracts";
import type { PrismaClient } from "../generated/prisma/client.js";
import { getDb } from "../db/prisma.js";
import { authenticateSessionToken } from "../features/auth/service.js";
import { getSessionTokenFromRequest } from "../features/auth/session.js";
import { ForbiddenError, UnauthenticatedError } from "../lib/errors.js";
import { hasPermission, type Permission } from "../lib/permissions.js";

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

declare global {
  namespace Express {
    interface Request {
      auth?: AuthContext;
    }
  }
}

/**
 * Core server authorization check: verifies a valid, non-expired session for an
 * active user with a cafeteria membership, then enforces `requiredPermission`.
 */
export async function verifySessionAuth(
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

/** Express middleware guarding protected routes and populating `req.auth`. */
export function requireAuth(requiredPermission?: Permission) {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    try {
      const rawToken = getSessionTokenFromRequest(req);
      if (!rawToken) {
        throw new UnauthenticatedError();
      }
      req.auth = await verifySessionAuth(getDb(), rawToken, requiredPermission);
      next();
    } catch (error) {
      next(error);
    }
  };
}
