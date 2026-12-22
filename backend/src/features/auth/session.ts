import type { CookieOptions, Request } from "express";

export const SESSION_COOKIE_NAME = "cafeteria_session";

/**
 * Determines whether the incoming Express request arrived over HTTPS
 * (directly or via a TLS-terminating reverse proxy).
 */
export function isHttpsRequest(req?: Pick<Request, "protocol" | "get">): boolean {
  if (!req) {
    return process.env.NODE_ENV === "production";
  }

  const forwardedProto = req.get("x-forwarded-proto")?.split(",")[0]?.trim();
  if (forwardedProto) {
    return forwardedProto.toLowerCase() === "https";
  }

  return req.protocol === "https";
}

/** Cookie attributes enforced for server-side session cookies (NFR-SEC-03). */
export function buildSessionCookieOptions(
  expiresAt: Date,
  req?: Pick<Request, "protocol" | "get">,
): CookieOptions {
  return {
    httpOnly: true,
    secure: isHttpsRequest(req),
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  };
}

/** Reads the raw session token from Express parsed cookies. */
export function getSessionTokenFromRequest(req: Request): string | undefined {
  const value: unknown = req.cookies?.[SESSION_COOKIE_NAME];
  return typeof value === "string" && value.length > 0 ? value : undefined;
}
