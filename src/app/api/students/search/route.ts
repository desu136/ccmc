import { NextResponse } from "next/server";
import { searchStudents } from "@/features/students/service";
import { requireApiSession } from "@/lib/auth-guard";
import { getDb } from "@/lib/db";
import { toSafeErrorResponse } from "@/lib/errors";

export async function GET(request: Request) {
  try {
    const ctx = await requireApiSession("students:search");
    const { searchParams } = new URL(request.url);
    const q = searchParams.get("q") ?? "";
    const status = (searchParams.get("status") ?? "ALL") as "ALL" | "ACTIVE" | "INACTIVE";
    const page = searchParams.get("page") ?? "1";
    const pageSize = searchParams.get("pageSize") ?? "10";

    const result = await searchStudents(getDb(), ctx, {
      q,
      status,
      page: Number(page),
      pageSize: Number(pageSize),
    });

    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    return toSafeErrorResponse(error);
  }
}
