import { NextResponse } from "next/server";
import { getHealthPayload } from "@/lib/app-info";

export async function GET() {
  return NextResponse.json(getHealthPayload(), { status: 200 });
}
