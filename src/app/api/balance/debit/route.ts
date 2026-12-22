import { NextResponse } from "next/server";
import { deductStudentBalance } from "@/features/balance/service";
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
    const ctx = await requireApiSession("balance:debit");
    const input =
      typeof body === "object" && body !== null
        ? {
            studentId:
              "studentId" in body && typeof body.studentId === "string" ? body.studentId : "",
            amount: "amount" in body && typeof body.amount === "string" ? body.amount : "",
            description:
              "description" in body && typeof body.description === "string"
                ? body.description
                : undefined,
          }
        : { studentId: "", amount: "" };

    const result = await deductStudentBalance(getDb(), ctx, input);
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    return toSafeErrorResponse(error);
  }
}
