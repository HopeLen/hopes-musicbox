// GET  /api/albums — list albums (optional ?q=, ?artistId=)
// POST /api/albums — create album (protected)
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { isAuthorizedFlex } from "@/lib/auth";
import { serializeAlbum } from "@/lib/serialize";
import type { Prisma } from "@prisma/client";
import type { AlbumDTO } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const q = (url.searchParams.get("q") || "").trim();
  const artistId = url.searchParams.get("artistId");

  const where: Prisma.AlbumWhereInput = {};
  if (q) where.title = { contains: q };
  if (artistId) where.artistId = artistId;

  const albums = await db.album.findMany({
    where,
    include: { artist: true, songs: true },
    orderBy: [{ releaseYear: "desc" }, { title: "asc" }],
  });

  const items: AlbumDTO[] = albums.map((a) =>
    serializeAlbum({ ...a, artist: a.artist ?? null, songs: a.songs ?? [] }),
  );
  return NextResponse.json({ items });
}

export async function POST(req: NextRequest) {
  if (!isAuthorizedFlex(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  let body: {
    title?: string;
    releaseYear?: number;
    imageUrl?: string;
    artistId?: string;
    artistName?: string;
  } = {};
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  if (!body.title?.trim()) {
    return NextResponse.json({ error: "title is required" }, { status: 400 });
  }

  let artistId = body.artistId ?? null;
  if (!artistId && body.artistName?.trim()) {
    const artist = await db.artist.upsert({
      where: { name: body.artistName.trim() },
      update: {},
      create: { name: body.artistName.trim() },
    });
    artistId = artist.id;
  }

  const album = await db.album.create({
    data: {
      title: body.title.trim(),
      releaseYear: body.releaseYear ?? null,
      imageUrl: body.imageUrl ?? null,
      artistId,
    },
    include: { artist: true, songs: true },
  });
  return NextResponse.json(
    serializeAlbum({
      ...album,
      artist: album.artist ?? null,
      songs: album.songs ?? [],
    }),
    { status: 201 },
  );
}
