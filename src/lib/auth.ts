// Hope's Musicbox — Auth helpers (JWT)
// Single-user admin auth: a hashed admin password lives in env, login returns a JWT,
// and protected routes verify it via verifyAuth().

import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import { NextRequest } from "next/server";

const ADMIN_PASSWORD = process.env.MUSICBOX_ADMIN_PASSWORD || "admin";
const JWT_SECRET = process.env.MUSICBOX_JWT_SECRET || "dev-secret-change-me";
const TOKEN_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

// Hash the env password once per process (bcrypt hashes are deterministic per salt,
// so we generate a salt once and reuse it for the lifetime of the process).
let cachedHash: string | null = null;
function getAdminHash(): string {
  if (cachedHash) return cachedHash;
  cachedHash = bcrypt.hashSync(ADMIN_PASSWORD, 10);
  return cachedHash;
}

export interface AuthPayload {
  sub: "admin";
  iat: number;
  exp: number;
}

export function verifyPassword(plain: string): boolean {
  try {
    return bcrypt.compareSync(plain, getAdminHash());
  } catch {
    return false;
  }
}

export function signToken(): { token: string; expiresAt: number } {
  const exp = Math.floor(Date.now() / 1000) + TOKEN_TTL_SECONDS;
  const token = jwt.sign({ sub: "admin" }, JWT_SECRET, {
    expiresIn: TOKEN_TTL_SECONDS,
  });
  return { token, expiresAt: exp };
}

export function verifyToken(token: string): AuthPayload | null {
  try {
    const payload = jwt.verify(token, JWT_SECRET) as AuthPayload;
    if (payload.sub !== "admin") return null;
    return payload;
  } catch {
    return null;
  }
}

/**
 * Extract & verify the bearer token from a request.
 * Returns true if the caller is authenticated.
 */
export function isAuthorized(req: NextRequest): boolean {
  const header = req.headers.get("authorization") || "";
  const match = header.match(/^Bearer\s+(.+)$/i);
  if (!match) return false;
  return verifyToken(match[1]) !== null;
}

/** Read the token from either Authorization header or the musicbox_token cookie. */
export function isAuthorizedFlex(req: NextRequest): boolean {
  if (isAuthorized(req)) return true;
  const cookie = req.cookies.get("musicbox_token")?.value;
  if (cookie && verifyToken(cookie)) return true;
  return false;
}
