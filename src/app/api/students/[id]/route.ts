import { NextResponse } from "next/server";
import { editStudent, getStudentDetail } from "@/features/students/service";
import { requireApiSession } from "@/lib/auth-guard";
import { isSameOriginRequest } from "@/lib/csrf";
import { getDb } from "@/lib/db";
import { toSafeErrorResponse } from "@/lib/errors";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const ctx = await requireApiSession("students:read");
    const { id } = await context.params;
    const student = await getStudentDetail(getDb(), ctx, id);
    return NextResponse.json(student, { status: 200 });
  } catch (error) {
    return toSafeErrorResponse(error);
  }
}

export async function PATCH(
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
    const input =
      typeof body === "object" && body !== null
        ? {
            fullName:
              "fullName" in body && typeof body.fullName === "string" ? body.fullName : "",
            phone: "phone" in body && typeof body.phone === "string" ? body.phone : undefined,
          }
        : { fullName: "" };

    const updated = await editStudent(getDb(), ctx, id, input);
    return NextResponse.json(updated, { status: 200 });
  } catch (error) {
    return toSafeErrorResponse(error);
  }
}
