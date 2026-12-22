import { ApiClientError, parseApiErrorResponse } from "@/lib/api-error";

export interface ApiRequestOptions {
  method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
  body?: unknown;
  headers?: HeadersInit;
  signal?: AbortSignal;
}

/**
 * Same-origin browser API client. Sends `HttpOnly` session cookies and
 * relies on same-origin routing (Next.js rewrites in dev, Nginx in prod).
 */
export async function apiRequest<T>(path: string, options: ApiRequestOptions = {}): Promise<T> {
  const headers = new Headers(options.headers);
  if (options.body !== undefined && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const res = await fetch(path, {
    method: options.method ?? "GET",
    headers,
    credentials: "same-origin",
    cache: "no-store",
    signal: options.signal,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  if (!res.ok) {
    throw await parseApiErrorResponse(res);
  }

  return (await res.json()) as T;
}

/**
 * Converts an unknown thrown error into a user-safe message for client UI.
 */
export function toSafeUiErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof ApiClientError) {
    return error.message;
  }
  return fallback;
}
