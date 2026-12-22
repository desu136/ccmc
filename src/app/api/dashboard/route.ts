import { NextResponse } from "next/server";
import { getDashboardSummary } from "@/features/dashboard/service";
import { requireApiSession } from "@/lib/auth-guard";
import { getDb } from "@/lib/db";
import { toSafeErrorResponse } from "@/lib/errors";

export async function GET() {
  try {
    const ctx = await requireApiSession("dashboard:read");
    const summary = await getDashboardSummary(getDb(), ctx);
    return NextResponse.json(summary, { status: 200 });
  } catch (error) {
    return toSafeErrorResponse(error);
  }
}
