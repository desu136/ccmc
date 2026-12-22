import { NextResponse } from "next/server";
import { adjustBalanceTransaction } from "@/features/balance/service";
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
            transactionId:
              "transactionId" in body && typeof body.transactionId === "string"
                ? body.transactionId
                : "",
            reason: "reason" in body && typeof body.reason === "string" ? body.reason : "",
          }
        : { transactionId: "", reason: "" };

    const result = await adjustBalanceTransaction(getDb(), ctx, input);
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    return toSafeErrorResponse(error);
  }
}
