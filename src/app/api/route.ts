// GET /api — API root: service info
import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({
    name: "Hope's Musicbox API",
    version: "1.0.0",
    endpoints: [
      "POST /api/auth/login",
      "GET  /api/auth/me",
      "POST /api/upload",
      "GET  /api/songs",
      "GET  /api/songs/:id",
      "GET  /api/songs/:id/stream",
      "DELETE /api/songs/:id",
      "GET/POST /api/albums",
      "GET/DELETE /api/albums/:id",
      "GET /api/artists",
      "GET /api/artists/:id",
      "GET/POST /api/playlists",
      "GET/PATCH/DELETE /api/playlists/:id",
      "POST/DELETE/PUT /api/playlists/:id/songs",
      "GET /api/artwork/:filename",
      "GET /api/stats",
    ],
  });
}
