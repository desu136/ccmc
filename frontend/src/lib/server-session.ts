import { headers } from "next/headers";
import { redirect } from "next/navigation";
import type { SessionUserDto } from "@cafeteria/contracts";
import { ApiClientError, parseApiErrorResponse } from "@/lib/api-error";

function getBackendInternalUrl(): string {
  return (process.env.BACKEND_INTERNAL_URL?.trim() || "http://127.0.0.1:4000").replace(
    /\/+$/,
    "",
  );
}

/**
 * Server Component fetch helper forwarding the incoming request's `Cookie` and
 * proxy headers directly to the Express backend with caching disabled.
 */
export async function serverApiRequest<T>(path: string): Promise<T> {
  const incoming = await headers();
  const forwarded = new Headers();

  const cookie = incoming.get("cookie");
  if (cookie) forwarded.set("cookie", cookie);

  const host = incoming.get("x-forwarded-host") ?? incoming.get("host");
  if (host) forwarded.set("x-forwarded-host", host);

  const proto = incoming.get("x-forwarded-proto");
  if (proto) forwarded.set("x-forwarded-proto", proto);

  const res = await fetch(`${getBackendInternalUrl()}${path}`, {
    method: "GET",
    headers: forwarded,
    cache: "no-store",
  });

  if (!res.ok) {
    throw await parseApiErrorResponse(res);
  }

  return (await res.json()) as T;
}

/** Reads the current authenticated session from `GET /api/auth/me`, returning `null` if unauthenticated. */
export async function getServerSession(): Promise<SessionUserDto | null> {
  try {
    return await serverApiRequest<SessionUserDto>("/api/auth/me");
  } catch (error) {
    if (error instanceof ApiClientError && error.status === 401) {
      return null;
    }
    throw error;
  }
}

/** Server Component auth guard; redirects unauthenticated visitors to `/login`. */
export async function requireServerSession(): Promise<SessionUserDto> {
  const session = await getServerSession();
  if (!session) {
    redirect("/login");
  }
  return session;
}
