// GET    /api/playlists/:id — playlist with songs (ordered by `order`)
// DELETE /api/playlists/:id — delete playlist (protected)
// PATCH  /api/playlists/:id — update name/description/image (protected)
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { isAuthorizedFlex } from "@/lib/auth";
import {
  serializePlaylistWithSongs,
  playlistWithSongsInclude,
} from "@/lib/serialize";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const playlist = await db.playlist.findUnique({
    where: { id },
    include: playlistWithSongsInclude,
  });
  if (!playlist)
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json(serializePlaylistWithSongs(playlist));
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  if (!isAuthorizedFlex(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await params;
  let body: { name?: string; description?: string; imageUrl?: string } = {};
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const data: Record<string, unknown> = {};
  if (typeof body.name === "string") data.name = body.name.trim();
  if (typeof body.description === "string")
    data.description = body.description.trim() || null;
  if (typeof body.imageUrl === "string") data.imageUrl = body.imageUrl || null;

  const playlist = await db.playlist.update({
    where: { id },
    data,
    include: playlistWithSongsInclude,
  });
  return NextResponse.json(serializePlaylistWithSongs(playlist));
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  if (!isAuthorizedFlex(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await params;
  await db.playlist.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
