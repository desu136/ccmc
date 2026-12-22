import { NextResponse } from "next/server";
import { getOwnerProfile, updateOwnerProfile } from "@/features/account/service";
import { requireApiSession } from "@/lib/auth-guard";
import { isSameOriginRequest } from "@/lib/csrf";
import { getDb } from "@/lib/db";
import { toSafeErrorResponse } from "@/lib/errors";

export async function GET() {
  try {
    const ctx = await requireApiSession("account:manage");
    const profile = await getOwnerProfile(getDb(), ctx);
    return NextResponse.json(profile, { status: 200 });
  } catch (error) {
    return toSafeErrorResponse(error);
  }
}

export async function PATCH(request: Request) {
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
            fullName:
              "fullName" in body && typeof body.fullName === "string" ? body.fullName : "",
            email: "email" in body && typeof body.email === "string" ? body.email : "",
            phone: "phone" in body && typeof body.phone === "string" ? body.phone : undefined,
          }
        : { fullName: "", email: "" };

    const updated = await updateOwnerProfile(getDb(), ctx, input);
    return NextResponse.json(updated, { status: 200 });
  } catch (error) {
    return toSafeErrorResponse(error);
  }
}
