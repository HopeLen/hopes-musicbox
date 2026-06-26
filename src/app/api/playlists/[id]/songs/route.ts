// POST   /api/playlists/:id/songs  — add a song to a playlist (protected)
//        Body: { songId, order? }  (order defaults to "append to end")
// DELETE /api/playlists/:id/songs  — remove a song from a playlist (protected)
//        Query: ?songId=...
// PUT    /api/playlists/:id/songs  — reorder (protected)
//        Body: { order: string[] }  array of songIds in new order
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { isAuthorizedFlex } from "@/lib/auth";
import {
  serializePlaylistWithSongs,
  playlistWithSongsInclude,
} from "@/lib/serialize";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  if (!isAuthorizedFlex(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await params;
  let body: { songId?: string; order?: number } = {};
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  if (!body.songId) {
    return NextResponse.json({ error: "songId is required" }, { status: 400 });
  }

  const [playlist, song] = await Promise.all([
    db.playlist.findUnique({ where: { id }, include: { songs: true } }),
    db.song.findUnique({ where: { id: body.songId } }),
  ]);
  if (!playlist)
    return NextResponse.json({ error: "Playlist not found" }, { status: 404 });
  if (!song)
    return NextResponse.json({ error: "Song not found" }, { status: 404 });

  // Append to end if no explicit order given.
  const nextOrder =
    body.order ??
    (playlist.songs.length > 0
      ? Math.max(...playlist.songs.map((s) => s.order)) + 1
      : 0);

  await db.songOnPlaylist.upsert({
    where: { songId_playlistId: { songId: song.id, playlistId: id } },
    update: { order: nextOrder },
    create: { songId: song.id, playlistId: id, order: nextOrder },
  });

  const refreshed = await db.playlist.findUnique({
    where: { id },
    include: playlistWithSongsInclude,
  });
  return NextResponse.json(
    refreshed ? serializePlaylistWithSongs(refreshed) : null,
    {
      status: 201,
    },
  );
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  if (!isAuthorizedFlex(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await params;
  const url = new URL(req.url);
  const songId = url.searchParams.get("songId");
  if (!songId) {
    return NextResponse.json(
      { error: "songId query param is required" },
      { status: 400 },
    );
  }

  await db.songOnPlaylist.delete({
    where: { songId_playlistId: { songId, playlistId: id } },
  });

  const refreshed = await db.playlist.findUnique({
    where: { id },
    include: playlistWithSongsInclude,
  });
  return NextResponse.json(
    refreshed ? serializePlaylistWithSongs(refreshed) : null,
  );
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  if (!isAuthorizedFlex(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await params;
  let body: { order?: string[] } = {};
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  if (!Array.isArray(body.order)) {
    return NextResponse.json(
      { error: "order must be an array of songIds" },
      { status: 400 },
    );
  }

  await db.$transaction(
    body.order.map((songId, idx) =>
      db.songOnPlaylist.update({
        where: { songId_playlistId: { songId, playlistId: id } },
        data: { order: idx },
      }),
    ),
  );

  const refreshed = await db.playlist.findUnique({
    where: { id },
    include: playlistWithSongsInclude,
  });
  return NextResponse.json(
    refreshed ? serializePlaylistWithSongs(refreshed) : null,
  );
}
