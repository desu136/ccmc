import { NextResponse } from "next/server";
import { listStudents, registerStudent } from "@/features/students/service";
import { requireApiSession } from "@/lib/auth-guard";
import { isSameOriginRequest } from "@/lib/csrf";
import { getDb } from "@/lib/db";
import { toSafeErrorResponse } from "@/lib/errors";

export async function GET(request: Request) {
  try {
    const ctx = await requireApiSession("students:read");
    const { searchParams } = new URL(request.url);
    const result = await listStudents(getDb(), ctx, {
      q: searchParams.get("q") ?? "",
      status: searchParams.get("status") ?? "ALL",
      page: searchParams.get("page") ?? "1",
      pageSize: searchParams.get("pageSize") ?? "25",
    });

    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    return toSafeErrorResponse(error);
  }
}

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
    const ctx = await requireApiSession("students:write");
    const input =
      typeof body === "object" && body !== null
        ? {
            fullName:
              "fullName" in body && typeof body.fullName === "string" ? body.fullName : "",
            phone: "phone" in body && typeof body.phone === "string" ? body.phone : undefined,
          }
        : { fullName: "" };

    const created = await registerStudent(getDb(), ctx, input);
    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    return toSafeErrorResponse(error);
  }
}
