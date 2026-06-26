// GET /api/vocalists/:id — vocalist + every song they appear on
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import {
  serializeVocalist,
  serializeSong,
  serializeAlbum,
} from "@/lib/serialize";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const vocalist = await db.vocalist.findUnique({
    where: { id },
    include: {
      songs: {
        include: {
          song: {
            include: {
              artist: true,
              albums: { include: { album: true }, take: 1 },
              vocalists: { include: { vocalist: true } },
            },
          },
        },
      },
    },
  });
  if (!vocalist)
    return NextResponse.json({ error: "Not found" }, { status: 404 });

  const songs = vocalist.songs.map((sov) => sov.song);
  // Unique albums the vocalist appears on (for a side panel).
  const albumMap = new Map<
    string,
    {
      album: NonNullable<(typeof songs)[number]["albums"][number]["album"]>;
      artistName: string | null;
    }
  >();
  for (const s of songs) {
    for (const soa of s.albums) {
      if (soa.album && !albumMap.has(soa.album.id)) {
        albumMap.set(soa.album.id, {
          album: soa.album,
          artistName: s.artist?.name ?? null,
        });
      }
    }
  }

  return NextResponse.json({
    ...serializeVocalist(vocalist, { songCount: songs.length }),
    songs: songs.map((s) =>
      serializeSong({
        ...s,
        artist: s.artist ?? null,
        albums: s.albums ?? [],
        vocalists: s.vocalists ?? [],
      }),
    ),
    albums: Array.from(albumMap.values()).map(({ album, artistName }) => ({
      ...serializeAlbum({ ...album, artist: null, songs: [] }),
      artistName,
    })),
  });
}
