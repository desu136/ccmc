import { NextResponse } from "next/server";
import { listStudentTransactions } from "@/features/balance/service";
import { requireApiSession } from "@/lib/auth-guard";
import { getDb } from "@/lib/db";
import { toSafeErrorResponse } from "@/lib/errors";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const ctx = await requireApiSession("transactions:read");
    const { id } = await context.params;
    const { searchParams } = new URL(request.url);
    const result = await listStudentTransactions(getDb(), ctx, id, {
      type: searchParams.get("type") ?? "ALL",
      fromDate: searchParams.get("fromDate") ?? undefined,
      toDate: searchParams.get("toDate") ?? undefined,
      page: searchParams.get("page") ?? "1",
      pageSize: searchParams.get("pageSize") ?? "25",
    });
    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    return toSafeErrorResponse(error);
  }
}
