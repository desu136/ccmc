import { NextResponse } from "next/server";
import { recordMeal } from "@/features/meals/service";
import { requireApiSession } from "@/lib/auth-guard";
import { isSameOriginRequest } from "@/lib/csrf";
import { getDb } from "@/lib/db";
import { toSafeErrorResponse, ValidationError } from "@/lib/errors";

export async function POST(request: Request) {
  try {
    if (!isSameOriginRequest(request)) {
      return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
    }

    const ctx = await requireApiSession("meals:record");

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      throw new ValidationError("Invalid request body.");
    }

    const studentId =
      typeof body === "object" &&
      body !== null &&
      "studentId" in body &&
      typeof body.studentId === "string"
        ? body.studentId
        : "";
    const mealTypeId =
      typeof body === "object" && body !== null && "mealTypeId" in body
        ? Number(body.mealTypeId)
        : 0;

    const recorded = await recordMeal(getDb(), ctx, { studentId, mealTypeId });
    return NextResponse.json(recorded, { status: 201 });
  } catch (error) {
    return toSafeErrorResponse(error);
  }
}
