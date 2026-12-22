import { NextResponse } from "next/server";
import { getStudentBalance } from "@/features/balance/service";
import { requireApiSession } from "@/lib/auth-guard";
import { getDb } from "@/lib/db";
import { toSafeErrorResponse } from "@/lib/errors";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const ctx = await requireApiSession("balance:read");
    const { id } = await context.params;
    const balance = await getStudentBalance(getDb(), ctx, id);
    return NextResponse.json(balance, { status: 200 });
  } catch (error) {
    return toSafeErrorResponse(error);
  }
}
