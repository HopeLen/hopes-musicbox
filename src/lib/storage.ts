// Hope's Musicbox — Local filesystem storage helpers
// Audio files live in MUSICBOX_AUDIO_DIR, artwork in MUSICBOX_ARTWORK_DIR.
// We store *relative* paths in the DB so the app is portable across hosts.

import path from "path";
import fs from "fs/promises";
import { randomUUID } from "crypto";

export const AUDIO_DIR =
  process.env.MUSICBOX_AUDIO_DIR || path.join(process.cwd(), "storage/audio");
export const ARTWORK_DIR =
  process.env.MUSICBOX_ARTWORK_DIR ||
  path.join(process.cwd(), "storage/artwork");

export async function ensureStorageDirs() {
  await fs.mkdir(AUDIO_DIR, { recursive: true });
  await fs.mkdir(ARTWORK_DIR, { recursive: true });
}

/**
 * Persist an audio buffer to disk. Returns the relative path (from AUDIO_DIR)
 * plus the generated filename and extension.
 */
export async function saveAudioFile(
  buffer: Buffer,
  ext: string,
): Promise<{ relativePath: string; filename: string }> {
  await ensureStorageDirs();
  const safeExt = ext.startsWith(".") ? ext : `.${ext}`;
  const filename = `${randomUUID()}${safeExt}`;
  const fullPath = path.join(AUDIO_DIR, filename);
  await fs.writeFile(fullPath, buffer);
  return { relativePath: filename, filename };
}

/**
 * Persist cover-art bytes to disk. Returns the relative path (from ARTWORK_DIR).
 */
export async function saveArtworkFile(
  buffer: Buffer,
  ext: string,
): Promise<{ relativePath: string; filename: string }> {
  await ensureStorageDirs();
  const safeExt = ext.startsWith(".") ? ext : `.${ext}`;
  const filename = `${randomUUID()}${safeExt}`;
  const fullPath = path.join(ARTWORK_DIR, filename);
  await fs.writeFile(fullPath, buffer);
  return { relativePath: filename, filename };
}

/** Resolve a relative audio path to an absolute filesystem path. */
export function resolveAudioPath(relativePath: string): string {
  return path.join(AUDIO_DIR, relativePath);
}

/** Resolve a relative artwork path to an absolute filesystem path. */
export function resolveArtworkPath(relativePath: string): string {
  return path.join(ARTWORK_DIR, relativePath);
}

/** Delete an audio file by relative path (no-op if missing). */
export async function deleteAudioFile(relativePath: string): Promise<void> {
  try {
    await fs.unlink(resolveAudioPath(relativePath));
  } catch {
    /* ignore */
  }
}

/** Delete artwork by relative path (no-op if missing). */
export async function deleteArtworkFile(relativePath: string): Promise<void> {
  try {
    await fs.unlink(resolveArtworkPath(relativePath));
  } catch {
    /* ignore */
  }
}

/** Guess an extension from a filename or mime type. */
export function extFromNameOrMime(
  filename?: string | null,
  mime?: string | null,
): string {
  if (filename && path.extname(filename))
    return path.extname(filename).toLowerCase();
  if (mime) {
    const map: Record<string, string> = {
      "audio/mpeg": ".mp3",
      "audio/mp3": ".mp3",
      "audio/wav": ".wav",
      "audio/x-wav": ".wav",
      "audio/wave": ".wav",
      "audio/ogg": ".ogg",
      "audio/flac": ".flac",
      "audio/x-flac": ".flac",
      "audio/aac": ".aac",
      "audio/mp4": ".m4a",
      "audio/x-m4a": ".m4a",
      "audio/webm": ".weba",
    };
    if (map[mime]) return map[mime];
  }
  return ".mp3";
}

/** Map an extension to a mime type (for streaming Content-Type). */
export function mimeFromExt(filename: string): string {
  const ext = path.extname(filename).toLowerCase();
  const map: Record<string, string> = {
    ".mp3": "audio/mpeg",
    ".wav": "audio/wav",
    ".ogg": "audio/ogg",
    ".flac": "audio/flac",
    ".aac": "audio/aac",
    ".m4a": "audio/mp4",
    ".weba": "audio/webm",
  };
  return map[ext] || "audio/mpeg";
}
