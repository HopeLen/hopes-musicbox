// Hope's Musicbox — global middleware
//
// 1. Rate limiting (in-memory sliding window) — the express-rate-limit equivalent.
//    Applies to /api/* to blunt abuse if the URL leaks. Single-process self-hosted
//    deployment makes an in-memory map sufficient.
// 2. (Auth is enforced per-route via isAuthorizedFlex; left out of global middleware
//    so public read endpoints + login + streaming remain accessible.)

import { NextRequest, NextResponse } from "next/server";

type Bucket = { count: number; resetAt: number };
const RATE_WINDOW_MS = 60_000; // 1 minute
const RATE_MAX = 300; // 300 req/min per IP — generous for a media player

const globalForRL = globalThis as unknown as {
  __musicboxRL?: Map<string, Bucket>;
};
const buckets: Map<string, Bucket> =
  globalForRL.__musicboxRL ?? (globalForRL.__musicboxRL = new Map());

function getClientIp(req: NextRequest): string {
  const xf = req.headers.get("x-forwarded-for");
  if (xf) return xf.split(",")[0]!.trim();
  const xr = req.headers.get("x-real-ip");
  if (xr) return xr.trim();
  return "local";
}

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (!pathname.startsWith("/api")) return NextResponse.next();

  const ip = getClientIp(req);
  const now = Date.now();
  let bucket = buckets.get(ip);
  if (!bucket || bucket.resetAt < now) {
    bucket = { count: 0, resetAt: now + RATE_WINDOW_MS };
    buckets.set(ip, bucket);
  }
  bucket.count += 1;
  if (bucket.count > RATE_MAX) {
    const retryAfter = Math.ceil((bucket.resetAt - now) / 1000);
    return NextResponse.json(
      { error: "Too many requests, slow down." },
      { status: 429, headers: { "Retry-After": String(retryAfter) } },
    );
  }

  // Periodically prune expired buckets to keep memory bounded.
  if (buckets.size > 5000) {
    for (const [k, v] of buckets) {
      if (v.resetAt < now) buckets.delete(k);
    }
  }

  const res = NextResponse.next();
  res.headers.set("X-RateLimit-Limit", String(RATE_MAX));
  res.headers.set(
    "X-RateLimit-Remaining",
    String(Math.max(0, RATE_MAX - bucket.count)),
  );
  return res;
}

export const config = {
  matcher: ["/api/:path*"],
};
