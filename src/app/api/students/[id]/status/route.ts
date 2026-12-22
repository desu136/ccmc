import { NextResponse } from "next/server";
import { updateStudentStatus } from "@/features/students/service";
import { requireApiSession } from "@/lib/auth-guard";
import { isSameOriginRequest } from "@/lib/csrf";
import { getDb } from "@/lib/db";
import { toSafeErrorResponse } from "@/lib/errors";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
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
    const ctx = await requireApiSession("students:write");
    const { id } = await context.params;
    const statusValue =
      typeof body === "object" && body !== null && "status" in body ? body.status : undefined;

    const updated = await updateStudentStatus(getDb(), ctx, id, {
      status: statusValue as "ACTIVE" | "INACTIVE",
    });
    return NextResponse.json(updated, { status: 200 });
  } catch (error) {
    return toSafeErrorResponse(error);
  }
}
