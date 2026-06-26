// GET /api/artists/:id — artist + their albums + songs
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import {
  serializeArtist,
  serializeAlbum,
  serializeSong,
} from "@/lib/serialize";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const artist = await db.artist.findUnique({
    where: { id },
    include: {
      albums: { include: { songs: true }, orderBy: { releaseYear: "desc" } },
      songs: {
        include: {
          albums: { include: { album: true }, take: 1 },
          vocalists: { include: { vocalist: true } },
        },
        orderBy: { title: "asc" },
      },
    },
  });
  if (!artist)
    return NextResponse.json({ error: "Not found" }, { status: 404 });

  return NextResponse.json({
    ...serializeArtist(artist, {
      songCount: artist.songs.length,
      albumCount: artist.albums.length,
    }),
    albums: artist.albums.map((a) =>
      serializeAlbum({ ...a, artist, songs: a.songs ?? [] }),
    ),
    songs: artist.songs.map((s) =>
      serializeSong({
        ...s,
        artist,
        albums: s.albums ?? [],
        vocalists: s.vocalists ?? [],
      }),
    ),
  });
}
