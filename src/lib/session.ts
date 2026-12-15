import { cookies } from "next/headers";
import { getDb } from "@/lib/db";
import { authenticateSessionToken, type AuthenticatedSession } from "@/features/auth/service";

export const SESSION_COOKIE_NAME = "cafeteria_session";

/** Cookie attributes enforced for server-side session cookies (NFR-SEC-03). */
export function buildSessionCookieOptions(expiresAt: Date) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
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
