// GET /api/artists — list artists (optional ?q=)
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { serializeArtist } from "@/lib/serialize";
import type { ArtistDTO } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const q = (url.searchParams.get("q") || "").trim();

  const artists = await db.artist.findMany({
    where: q ? { name: { contains: q } } : undefined,
    orderBy: { name: "asc" },
  });

  // Attach counts in a single pass.
  const ids = artists.map((a) => a.id);
  const [songCounts, albumCounts] = await Promise.all([
    db.song.groupBy({
      by: ["artistId"],
      where: { artistId: { in: ids } },
      _count: { _all: true },
    }),
    db.album.groupBy({
      by: ["artistId"],
      where: { artistId: { in: ids } },
      _count: { _all: true },
    }),
  ]);
  const songMap = new Map(songCounts.map((s) => [s.artistId, s._count._all]));
  const albumMap = new Map(albumCounts.map((s) => [s.artistId, s._count._all]));

  const items: ArtistDTO[] = artists.map((a) =>
    serializeArtist(a, {
      songCount: songMap.get(a.id) ?? 0,
      albumCount: albumMap.get(a.id) ?? 0,
    }),
  );
  return NextResponse.json({ items });
}
