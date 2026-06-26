// POST /api/auth/login
// Body: { password: string }
// Returns: { token, expiresAt } — JWT stored as httpOnly cookie + returned in body.

import { NextRequest, NextResponse } from "next/server";
import { verifyPassword, signToken } from "@/lib/auth";
import type { LoginResponse } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  let body: { password?: string } = {};
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const password = (body.password || "").trim();
  if (!password) {
    return NextResponse.json(
      { error: "Password is required" },
      { status: 400 },
    );
  }

  if (!verifyPassword(password)) {
    // Slight delay to blunt brute-force attempts (paired with rate-limit middleware).
    await new Promise((r) => setTimeout(r, 400));
    return NextResponse.json({ error: "Invalid password" }, { status: 401 });
  }

  const { token, expiresAt } = signToken();
  const res = NextResponse.json<LoginResponse>({ token, expiresAt });
  res.cookies.set("musicbox_token", token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: Math.floor(expiresAt - Date.now() / 1000),
  });
  return res;
}
