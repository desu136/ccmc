import { cookies } from "next/headers";
import { getDb } from "@/lib/db";
import { authenticateSessionToken, type AuthenticatedSession } from "@/features/auth/service";

export const SESSION_COOKIE_NAME = "cafeteria_session";

/**
 * Determines whether the incoming request arrived over HTTPS (directly or via
 * a TLS-terminating reverse proxy such as Vercel/Nginx).
 */
export function isHttpsRequest(request?: Request): boolean {
  if (!request) {
    return process.env.NODE_ENV === "production";
  }

  const forwardedProto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
  if (forwardedProto) {
    return forwardedProto.toLowerCase() === "https";
  }

  try {
    return new URL(request.url).protocol === "https:";
  } catch {
    return process.env.NODE_ENV === "production";
  }
}

/**
 * Cookie attributes enforced for server-side session cookies (NFR-SEC-03).
 * Sets `Secure` whenever the request arrives over HTTPS, while allowing
 * plain-HTTP local/LAN testing when running `next dev` or `next start` locally.
 */
export function buildSessionCookieOptions(expiresAt: Date, request?: Request) {
  return {
    httpOnly: true,
    secure: isHttpsRequest(request),
    sameSite: "lax" as const,
    path: "/",
    expires: expiresAt,
  };
}

/** Reads the raw session token from the incoming request cookies. */
export async function getSessionTokenFromCookies(): Promise<string | undefined> {
  const cookieStore = await cookies();
  return cookieStore.get(SESSION_COOKIE_NAME)?.value;
}

/** Loads and validates the current authenticated session on the server. */
export async function getCurrentSession(): Promise<AuthenticatedSession | null> {
  const rawToken = await getSessionTokenFromCookies();
  if (!rawToken) {
    return null;
  }
  return authenticateSessionToken(getDb(), rawToken);
}
