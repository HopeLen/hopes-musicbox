// GET /api/stats — counts for the home dashboard + recently added + top played.
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import {
  serializeSong,
  serializeAlbum,
  serializePlaylist,
  serializeVocalist,
  songInclude,
} from "@/lib/serialize";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const [
    songCount,
    albumCount,
    artistCount,
    playlistCount,
    vocalistCount,
    recentSongs,
    recentAlbums,
    recentPlaylists,
    topSongs,
    topVocalistsRaw,
  ] = await Promise.all([
    db.song.count(),
    db.album.count(),
    db.artist.count(),
    db.playlist.count(),
    db.vocalist.count(),
    db.song.findMany({
      take: 6,
      orderBy: { createdAt: "desc" },
      include: songInclude,
    }),
    db.album.findMany({
      take: 6,
      orderBy: { createdAt: "desc" },
      include: { artist: true, songs: true },
    }),
    db.playlist.findMany({
      take: 6,
      orderBy: { createdAt: "desc" },
      include: { songs: true },
    }),
    db.song.findMany({
      take: 8,
      orderBy: { playCount: "desc" },
      include: songInclude,
    }),
    // Top vocalists by number of songs they appear on.
    db.songOnVocalist.groupBy({
      by: ["vocalistId"],
      _count: { vocalistId: true },
      orderBy: { _count: { vocalistId: "desc" } },
      take: 8,
    }),
  ]);

  const topVocalistIds = topVocalistsRaw.map((t) => t.vocalistId);
  const topVocalistRows = topVocalistIds.length
    ? await db.vocalist.findMany({ where: { id: { in: topVocalistIds } } })
    : [];
  const vocalistMap = new Map(topVocalistRows.map((v) => [v.id, v]));
  const topVocalists = topVocalistsRaw
    .map((t) => {
      const v = vocalistMap.get(t.vocalistId);
      if (!v) return null;
      return serializeVocalist(v, { songCount: t._count.vocalistId });
    })
    .filter(Boolean);

  return NextResponse.json({
    counts: {
      songs: songCount,
      albums: albumCount,
      artists: artistCount,
      playlists: playlistCount,
      vocalists: vocalistCount,
    },
    recentSongs: recentSongs.map((s) =>
      serializeSong({
        ...s,
        artist: s.artist ?? null,
        albums: s.albums ?? [],
        vocalists: s.vocalists ?? [],
      }),
    ),
    recentAlbums: recentAlbums.map((a) =>
      serializeAlbum({ ...a, artist: a.artist ?? null, songs: a.songs ?? [] }),
    ),
    recentPlaylists: recentPlaylists.map((p) =>
      serializePlaylist(p, { songCount: p.songs.length }),
    ),
    topSongs: topSongs.map((s) =>
      serializeSong({
        ...s,
        artist: s.artist ?? null,
        albums: s.albums ?? [],
        vocalists: s.vocalists ?? [],
      }),
    ),
    topVocalists,
  });
}
