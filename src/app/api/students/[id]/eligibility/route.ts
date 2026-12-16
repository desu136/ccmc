import { NextResponse } from "next/server";
import { getStudentEligibility } from "@/features/meals/service";
import { requireApiSession } from "@/lib/auth-guard";
import { getDb } from "@/lib/db";
import { toSafeErrorResponse } from "@/lib/errors";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const ctx = await requireApiSession("eligibility:read");
    const { id } = await context.params;
    const result = await getStudentEligibility(getDb(), ctx, id);
    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    return toSafeErrorResponse(error);
  }
}
