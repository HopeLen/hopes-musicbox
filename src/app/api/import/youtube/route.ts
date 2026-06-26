// POST /api/import/youtube  (Protected)
//
// Body: {
//   url: string,                 // YouTube (or any yt-dlp-supported) video URL
//   title?: string,              // override (defaults to video page title)
//   artist?: string,             // override (defaults to channel/uploader)
//   album?: string,
//   albumArtist?: string,
//   releaseYear?: number,
//   trackNumber?: number,
//   vocalists?: string[]         // guest vocalist names — manual entry
// }
//
// Downloads the audio with yt-dlp (bestaudio -> mp3, with --embed-thumbnail
// and --add-metadata), parses the result with music-metadata for the true
// duration + embedded cover art, persists audio + artwork to the local disk,
// and creates the Song/Artist/Album/Vocalist rows.
//
// NOTE: yt-dlp runs as a child process. On residential IPs this works
// out-of-the-box; cloud IPs may hit YouTube's bot-detection — in that case
// set MUSICBOX_YT_COOKIES to a cookies.txt path (see README).

import { NextRequest, NextResponse } from "next/server";
import { isAuthorizedFlex } from "@/lib/auth";
import { downloadYoutubeAudio, readAndCleanup } from "@/lib/ytdlp";
import { createSongFromBuffer } from "@/lib/createSong";
import { extFromNameOrMime } from "@/lib/storage";
import type { UploadResponse } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
// YouTube downloads + transcoding can take a while for long videos.
export const maxDuration = 300;

interface ImportBody {
  url?: string;
  title?: string;
  artist?: string;
  album?: string;
  albumArtist?: string;
  releaseYear?: number;
  trackNumber?: number;
  vocalists?: string[];
}

export async function POST(req: NextRequest) {
  if (!isAuthorizedFlex(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: ImportBody = {};
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const url = (body.url || "").trim();
  if (!url) {
    return NextResponse.json(
      { error: "A video URL is required" },
      { status: 400 },
    );
  }

  // Step 1 — download the audio via yt-dlp.
  let yt;
  try {
    yt = await downloadYoutubeAudio(url);
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Download failed";
    return NextResponse.json({ error: msg }, { status: 422 });
  }

  // Step 2 — read the file into memory + clean up the temp dir.
  const buffer = await readAndCleanup(yt);

  // yt-dlp writes to <uuid>.mp3 (or other ext). Use the actual filename for ext detection.
  const filename = yt.filePath.split("/").pop() || "download.mp3";

  // Step 3 — persist via the shared helper (parses metadata, saves files, creates DB rows).
  try {
    const result = await createSongFromBuffer({
      buffer,
      filename,
      mimeType: "audio/mpeg",
      // Fall back to the values yt-dlp scraped when no explicit override given.
      title: body.title?.trim() || yt.title || undefined,
      artist: body.artist?.trim() || yt.uploader || undefined,
      album: body.album?.trim() || undefined,
      albumArtist: body.albumArtist?.trim() || undefined,
      releaseYear:
        typeof body.releaseYear === "number" ? body.releaseYear : undefined,
      trackNumber:
        typeof body.trackNumber === "number" ? body.trackNumber : undefined,
      vocalistNames: Array.isArray(body.vocalists)
        ? body.vocalists.map((v) => String(v)).filter(Boolean)
        : [],
    });

    // Stash the source URL for traceability (best-effort, non-fatal).
    if (yt.webpageUrl) {
      // No DB column for this yet — could be added later. Kept silent.
    }

    return NextResponse.json<UploadResponse>(result, { status: 201 });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Import failed" },
      { status: 500 },
    );
  }
}
