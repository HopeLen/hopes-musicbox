// GET    /api/songs/:id  — fetch one song (with vocalists)
// PATCH  /api/songs/:id  — edit title/artist/album/albumArtist/releaseYear/trackNumber/vocalists (protected)
// DELETE /api/songs/:id  — delete song (protected) + remove file from disk
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { isAuthorizedFlex } from "@/lib/auth";
import { serializeSong, songInclude } from "@/lib/serialize";
import { deleteAudioFile } from "@/lib/storage";
import { upsertVocalistsByName, syncSongVocalists } from "@/lib/vocalists";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const song = await db.song.findUnique({
    where: { id },
    include: songInclude,
  });
  if (!song) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json(
    serializeSong({
      ...song,
      artist: song.artist ?? null,
      albums: song.albums ?? [],
      vocalists: song.vocalists ?? [],
    }),
  );
}

interface PatchBody {
  title?: string;
  artist?: string; // change the song's artist (upsert by name)
  album?: string; // change/assign the album (upsert by name)
  albumArtist?: string;
  releaseYear?: number | null;
  trackNumber?: number;
  vocalists?: string[]; // REPLACE the vocalist list with these names
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  if (!isAuthorizedFlex(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await params;

  let body: PatchBody = {};
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const existing = await db.song.findUnique({
    where: { id },
    include: songInclude,
  });
  if (!existing)
    return NextResponse.json({ error: "Not found" }, { status: 404 });

  // --- Artist change ---
  let artistId = existing.artistId;
  if (
    typeof body.artist === "string" &&
    body.artist.trim() &&
    body.artist !== existing.artist?.name
  ) {
    const artist = await db.artist.upsert({
      where: { name: body.artist.trim() },
      update: {},
      create: { name: body.artist.trim() },
    });
    artistId = artist.id;
  }

  // --- Album change (replace album membership) ---
  // We only reassign if an album name is explicitly provided.
  if (typeof body.album === "string" && body.album.trim()) {
    const albumArtistName =
      (typeof body.albumArtist === "string" && body.albumArtist.trim()) ||
      existing.artist?.name ||
      "Unknown Artist";
    const albumArtist = await db.artist.upsert({
      where: { name: albumArtistName },
      update: {},
      create: { name: albumArtistName },
    });
    // Find or create the album by (title, artist).
    let album = await db.album.findFirst({
      where: { title: body.album.trim(), artistId: albumArtist.id },
    });
    if (!album) {
      album = await db.album.create({
        data: {
          title: body.album.trim(),
          releaseYear: body.releaseYear ?? null,
          artistId: albumArtist.id,
        },
      });
    }
    const trackNumber =
      typeof body.trackNumber === "number" ? body.trackNumber : 1;
    // Remove old album memberships, add the new one.
    await db.songOnAlbum.deleteMany({ where: { songId: id } });
    await db.songOnAlbum.upsert({
      where: { songId_albumId: { songId: id, albumId: album.id } },
      update: { trackNumber },
      create: { songId: id, albumId: album.id, trackNumber },
    });
  }

  // --- Song core fields ---
  const data: Record<string, unknown> = {};
  if (typeof body.title === "string" && body.title.trim())
    data.title = body.title.trim();
  if (artistId !== existing.artistId) data.artistId = artistId;

  if (Object.keys(data).length > 0) {
    await db.song.update({ where: { id }, data });
  }

  // --- Vocalists (replace semantics) ---
  if (Array.isArray(body.vocalists)) {
    const vocalistIds = await upsertVocalistsByName(body.vocalists);
    await syncSongVocalists(id, vocalistIds);
  }

  const refreshed = await db.song.findUnique({
    where: { id },
    include: songInclude,
  });
  return NextResponse.json(
    refreshed
      ? serializeSong({
          ...refreshed,
          artist: refreshed.artist ?? null,
          albums: refreshed.albums ?? [],
          vocalists: refreshed.vocalists ?? [],
        })
      : { ok: true },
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
  const song = await db.song.findUnique({ where: { id } });
  if (!song) return NextResponse.json({ error: "Not found" }, { status: 404 });

  // Cascade deletes handle junction rows; we just remove the audio file.
  await db.song.delete({ where: { id } });
  await deleteAudioFile(song.audioUrl);
  return NextResponse.json({ ok: true });
}
