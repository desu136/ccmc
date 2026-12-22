import { NextResponse } from "next/server";
import { changeOwnerPassword } from "@/features/account/service";
import { requireApiSession } from "@/lib/auth-guard";
import { isSameOriginRequest } from "@/lib/csrf";
import { getDb } from "@/lib/db";
import { toSafeErrorResponse } from "@/lib/errors";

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

  try {
    const ctx = await requireApiSession("account:manage");
    const input =
      typeof body === "object" && body !== null
        ? {
            currentPassword:
              "currentPassword" in body && typeof body.currentPassword === "string"
                ? body.currentPassword
                : "",
            newPassword:
              "newPassword" in body && typeof body.newPassword === "string"
                ? body.newPassword
                : "",
            confirmPassword:
              "confirmPassword" in body && typeof body.confirmPassword === "string"
                ? body.confirmPassword
                : "",
          }
        : { currentPassword: "", newPassword: "", confirmPassword: "" };

    const result = await changeOwnerPassword(getDb(), ctx, input);
    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    return toSafeErrorResponse(error);
  }
}
