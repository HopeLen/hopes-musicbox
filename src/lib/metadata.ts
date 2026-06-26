// Hope's Musicbox — Audio metadata extraction
// Uses the `music-metadata` npm package to parse ID3/FLAC/OGG tags directly from
// the uploaded file buffer, extracting Title, Artist, Album, Duration and embedded
// cover art. This mirrors the apps/api upload logic in the original spec.

import { parseBuffer } from "music-metadata";
import type { IAudioMetadata } from "music-metadata";

export interface ExtractedMetadata {
  title: string | null;
  artist: string | null;
  album: string | null;
  albumArtist: string | null;
  year: number | null;
  trackNumber: number | null;
  duration: number | null; // seconds (integer)
  cover: {
    data: Buffer;
    format: string; // e.g. image/jpeg
  } | null;
}

/**
 * Parse an audio buffer and pull out everything we care about.
 * Never throws — on failure returns null fields so the caller can fall back to
 * the user-supplied metadata or the filename.
 */
export async function extractMetadata(
  buffer: Buffer,
  mimeType?: string,
): Promise<ExtractedMetadata> {
  const result: ExtractedMetadata = {
    title: null,
    artist: null,
    album: null,
    albumArtist: null,
    year: null,
    trackNumber: null,
    duration: null,
    cover: null,
  };

  try {
    let metadata: IAudioMetadata;
    try {
      metadata = await parseBuffer(buffer, mimeType ? { mimeType } : undefined);
    } catch {
      // Retry without the mime hint — music-metadata can often sniff the format.
      metadata = await parseBuffer(buffer);
    }

    const c = metadata.common;
    result.title = c.title || null;
    result.artist = c.artist || null;
    result.album = c.album || null;
    result.albumArtist = c.albumartist || null;
    result.year = c.year ?? null;
    result.trackNumber = c.track?.no ?? null;

    if (metadata.format.duration) {
      result.duration = Math.round(metadata.format.duration);
    }

    const picture = c.picture?.[0];
    if (picture && picture.data && picture.format) {
      result.cover = {
        data: Buffer.isBuffer(picture.data)
          ? picture.data
          : Buffer.from(picture.data as Uint8Array),
        format: picture.format,
      };
    }
  } catch {
    // Swallow — return the empty result.
  }

  return result;
}

/** Derive a friendly title from a filename when no ID3 title is present. */
export function titleFromFilename(filename: string): string {
  const base = filename.replace(/^.*[\\/]/, "");
  const noExt = base.replace(/\.[^/.]+$/, "");
  return noExt
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

/** Map a cover-art mime format to a file extension. */
export function extFromCoverFormat(format: string): string {
  if (format.includes("png")) return ".png";
  if (format.includes("webp")) return ".webp";
  return ".jpg";
}
