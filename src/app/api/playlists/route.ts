// GET  /api/playlists — list playlists
// POST /api/playlists — create playlist (protected)
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { isAuthorizedFlex } from "@/lib/auth";
import { serializePlaylist } from "@/lib/serialize";
import type { PlaylistDTO } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const q = (url.searchParams.get("q") || "").trim();

  const playlists = await db.playlist.findMany({
    where: q ? { name: { contains: q } } : undefined,
    include: { songs: true },
    orderBy: { createdAt: "desc" },
  });

  const items: PlaylistDTO[] = playlists.map((p) =>
    serializePlaylist(p, { songCount: p.songs.length }),
  );
  return NextResponse.json({ items });
}

export async function POST(req: NextRequest) {
  if (!isAuthorizedFlex(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  let body: { name?: string; description?: string; imageUrl?: string } = {};
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  if (!body.name?.trim()) {
    return NextResponse.json({ error: "name is required" }, { status: 400 });
  }

  const playlist = await db.playlist.create({
    data: {
      name: body.name.trim(),
      description: body.description?.trim() || null,
      imageUrl: body.imageUrl ?? null,
    },
    include: { songs: true },
  });
  return NextResponse.json(serializePlaylist(playlist, { songCount: 0 }), {
    status: 201,
  });
}
