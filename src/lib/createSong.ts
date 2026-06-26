// Hope's Musicbox — Shared song-persistence helper.
// Used by both the file-upload route and the YouTube-import route so they share
// the exact same logic: parse metadata, save audio + cover art, upsert
// artist/album/vocalists, create the song + junction rows.

import { db } from "@/lib/db";
import {
  saveAudioFile,
  saveArtworkFile,
  extFromNameOrMime,
  ensureStorageDirs,
} from "@/lib/storage";
import {
  extractMetadata,
  titleFromFilename,
  extFromCoverFormat,
} from "@/lib/metadata";
import { upsertVocalistsByName, syncSongVocalists } from "@/lib/vocalists";
import { serializeSong } from "@/lib/serialize";
import type { UploadResponse } from "@/lib/types";

export interface CreateSongInput {
  buffer: Buffer;
  filename: string;
  mimeType?: string;
  // Overrides (all optional — fall back to extracted metadata, then filename)
  title?: string;
  artist?: string;
  album?: string;
  albumArtist?: string;
  releaseYear?: number;
  trackNumber?: number;
  vocalistNames?: string[];
}

export async function createSongFromBuffer(
  input: CreateSongInput,
): Promise<UploadResponse> {
  await ensureStorageDirs();

  const { buffer, filename, mimeType } = input;

  const ext = extFromNameOrMime(filename, mimeType);
  const metadata = await extractMetadata(buffer, mimeType || undefined);

  const title =
    input.title?.trim() || metadata.title || titleFromFilename(filename);
  const artistName =
    input.artist?.trim() ||
    metadata.artist ||
    metadata.albumArtist ||
    "Unknown Artist";
  const albumName = input.album?.trim() || metadata.album || null;
  const albumArtistName =
    input.albumArtist?.trim() || metadata.albumArtist || artistName;
  const year = input.releaseYear ?? metadata.year ?? null;
  const trackNumber = input.trackNumber ?? metadata.trackNumber ?? 1;
  const duration = metadata.duration ?? 0;
  const vocalistNames = input.vocalistNames ?? [];

  const audioSave = await saveAudioFile(buffer, ext);

  let artworkRelPath: string | null = null;
  if (metadata.cover) {
    const artExt = extFromCoverFormat(metadata.cover.format);
    const artSave = await saveArtworkFile(metadata.cover.data, artExt);
    artworkRelPath = artSave.relativePath;
  }

  const vocalistIds = await upsertVocalistsByName(vocalistNames);

  const result = await db.$transaction(async (tx) => {
    const artist = await tx.artist.upsert({
      where: { name: artistName },
      update: {},
      create: {
        name: artistName,
        imageUrl: artworkRelPath,
      },
    });

    let albumId: string | null = null;
    let albumRecord = null;
    if (albumName) {
      const albumArtist = await tx.artist.upsert({
        where: { name: albumArtistName },
        update: {},
        create: { name: albumArtistName, imageUrl: artworkRelPath },
      });
      albumRecord = await tx.album.create({
        data: {
          title: albumName,
          releaseYear: year,
          imageUrl: artworkRelPath,
          artistId: albumArtist.id,
        },
      });
      albumId = albumRecord.id;
    }

    const song = await tx.song.create({
      data: {
        title,
        duration,
        audioUrl: audioSave.relativePath,
        mimeType: mimeType || "audio/mpeg",
        artistId: artist.id,
      },
      include: {
        artist: true,
        albums: { include: { album: true }, take: 1 },
        vocalists: { include: { vocalist: true } },
      },
    });

    if (albumId) {
      await tx.songOnAlbum.create({
        data: { songId: song.id, albumId, trackNumber },
      });
    }

    return { song, artist, album: albumRecord };
  });

  // Vocalist junctions (outside the tx — they don't need to be atomic with the song).
  if (vocalistIds.length > 0) {
    await syncSongVocalists(result.song.id, vocalistIds);
    // re-fetch with vocalists attached for serialization
    const refreshed = await db.song.findUnique({
      where: { id: result.song.id },
      include: {
        artist: true,
        albums: { include: { album: true }, take: 1 },
        vocalists: { include: { vocalist: true } },
      },
    });
    if (refreshed) result.song = refreshed;
  }

  const songDto = serializeSong({
    ...result.song,
    artist: result.song.artist ?? null,
    albums: result.song.albums ?? [],
    vocalists: result.song.vocalists ?? [],
  });

  return {
    song: songDto,
    artist: result.artist
      ? {
          id: result.artist.id,
          name: result.artist.name,
          imageUrl: result.artist.imageUrl ?? null,
        }
      : undefined,
    album: result.album
      ? {
          id: result.album.id,
          title: result.album.title,
          releaseYear: result.album.releaseYear ?? null,
          imageUrl: result.album.imageUrl ?? null,
          artistId: result.album.artistId ?? null,
        }
      : undefined,
  };
}
