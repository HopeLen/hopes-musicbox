// GET /api/auth/me — checks whether the current session is authenticated.
import { NextRequest, NextResponse } from "next/server";
import { isAuthorizedFlex } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  return NextResponse.json({ authenticated: isAuthorizedFlex(req) });
}
