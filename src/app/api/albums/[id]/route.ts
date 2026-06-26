// GET    /api/albums/:id — album with its songs (ordered by trackNumber)
// DELETE /api/albums/:id — delete album (protected)
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { isAuthorizedFlex } from "@/lib/auth";
import {
  serializeAlbumWithSongs,
  albumWithSongsInclude,
} from "@/lib/serialize";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const album = await db.album.findUnique({
    where: { id },
    include: albumWithSongsInclude,
  });
  if (!album) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json(serializeAlbumWithSongs(album));
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  if (!isAuthorizedFlex(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await params;
  await db.album.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
