export interface HeaderReader {
  get(name: string): string | undefined;
}

/**
 * Verifies that a state-changing request originates from the same host
 * (defense-in-depth CSRF protection alongside SameSite=Lax session cookies).
 */
export function isSameOriginHeaders(headers: HeaderReader): boolean {
  const forwardedHost = headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  const host = forwardedHost ?? headers.get("host")?.trim();
  if (!host) {
    return false;
  }

  const originHeader = headers.get("origin");
  if (originHeader) {
    try {
      const originUrl = new URL(originHeader);
      return originUrl.host.toLowerCase() === host.toLowerCase();
    } catch {
      return false;
    }
  }

  const refererHeader = headers.get("referer");
  if (refererHeader) {
    try {
      const refererUrl = new URL(refererHeader);
      return refererUrl.host.toLowerCase() === host.toLowerCase();
    } catch {
      return false;
    }
  }

  return false;
}
