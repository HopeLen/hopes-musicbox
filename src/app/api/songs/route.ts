// GET /api/songs — paginated, searchable list of songs.
// Query params: q (search, also matches vocalist name), page (1-based),
// pageSize (default 50), artistId, albumId, vocalistId
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { serializeSong, songInclude } from "@/lib/serialize";
import type { Paginated, SongDTO } from "@/lib/types";
import type { Prisma } from "@prisma/client";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const q = (url.searchParams.get("q") || "").trim();
  const page = Math.max(
    1,
    parseInt(url.searchParams.get("page") || "1", 10) || 1,
  );
  const pageSize = Math.min(
    200,
    Math.max(1, parseInt(url.searchParams.get("pageSize") || "50", 10) || 50),
  );
  const artistId = url.searchParams.get("artistId");
  const albumId = url.searchParams.get("albumId");
  const vocalistId = url.searchParams.get("vocalistId");

  const where: Prisma.SongWhereInput = {};
  if (q) {
    where.OR = [
      { title: { contains: q } },
      { artist: { name: { contains: q } } },
      { albums: { some: { album: { title: { contains: q } } } } },
      { vocalists: { some: { vocalist: { name: { contains: q } } } } },
    ];
  }
  if (artistId) where.artistId = artistId;
  if (albumId) where.albums = { some: { albumId } };
  if (vocalistId) where.vocalists = { some: { vocalistId } };

  const [total, songs] = await Promise.all([
    db.song.count({ where }),
    db.song.findMany({
      where,
      include: songInclude,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
  ]);

  const items: SongDTO[] = songs.map((s) =>
    serializeSong({
      ...s,
      artist: s.artist ?? null,
      albums: s.albums ?? [],
      vocalists: s.vocalists ?? [],
    }),
  );

  return NextResponse.json<Paginated<SongDTO>>({
    items,
    total,
    page,
    pageSize,
    hasMore: page * pageSize < total,
  });
}
