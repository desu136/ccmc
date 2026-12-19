import { NextResponse } from "next/server";
import { isSameOriginRequest } from "@/lib/csrf";
import { getDb } from "@/lib/db";
import { logServerError } from "@/lib/logger";
import { buildSessionCookieOptions, SESSION_COOKIE_NAME } from "@/lib/session";
import { loginWithPassword } from "@/features/auth/service";

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const email =
    typeof body === "object" && body !== null && "email" in body && typeof body.email === "string"
      ? body.email
      : "";
  const password =
    typeof body === "object" &&
    body !== null &&
    "password" in body &&
    typeof body.password === "string"
      ? body.password
      : "";

  try {
    const result = await loginWithPassword(getDb(), {
      email,
      password,
    });

    if (!result.ok) {
      return NextResponse.json({ error: result.message }, { status: result.status });
    }

    const response = NextResponse.json({ ok: true, redirectTo: "/meal-check" }, { status: 200 });
    response.cookies.set(
      SESSION_COOKIE_NAME,
      result.token,
      buildSessionCookieOptions(result.expiresAt, request),
    );
    return response;
  } catch (error) {
    logServerError("auth.login_error", error);
    return NextResponse.json(
      { error: "Unable to sign in right now. Please try again." },
      { status: 500 },
    );
  }
}
