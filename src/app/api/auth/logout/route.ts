import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { isSameOriginRequest } from "@/lib/csrf";
import { getDb } from "@/lib/db";
import { logServerError } from "@/lib/logger";
import { buildSessionCookieOptions, SESSION_COOKIE_NAME } from "@/lib/session";
import { logoutBySessionToken } from "@/features/auth/service";

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  try {
    const cookieStore = await cookies();
    const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    await logoutBySessionToken(getDb(), rawToken);

    const response = NextResponse.json({ ok: true, redirectTo: "/login" }, { status: 200 });
    response.cookies.set(SESSION_COOKIE_NAME, "", {
      ...buildSessionCookieOptions(new Date(0), request),
      maxAge: 0,
    });
    return response;
  } catch (error) {
    logServerError("auth.logout_error", error);
    return NextResponse.json(
      { error: "Unable to sign out right now. Please try again." },
      { status: 500 },
    );
  }
}
