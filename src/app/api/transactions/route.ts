import { NextResponse } from "next/server";
import { listBalanceTransactions } from "@/features/balance/service";
import { requireApiSession } from "@/lib/auth-guard";
import { getDb } from "@/lib/db";
import { toSafeErrorResponse } from "@/lib/errors";

export async function GET(request: Request) {
  try {
    const ctx = await requireApiSession("transactions:read");
    const { searchParams } = new URL(request.url);
    const result = await listBalanceTransactions(getDb(), ctx, {
      type: searchParams.get("type") ?? "ALL",
      studentId: searchParams.get("studentId") ?? undefined,
      q: searchParams.get("q") ?? "",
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
