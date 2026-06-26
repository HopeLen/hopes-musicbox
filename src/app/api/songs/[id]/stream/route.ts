// GET /api/songs/:id/stream
//
// THE CRITICAL FEATURE — HTTP Range-request audio streaming (RFC 7233).
//
// Supports seeking/scrubbing by honoring the `Range: bytes=start-end` header and
// replying with `206 Partial Content` + `Content-Range`/`Accept-Ranges` headers.
// The file is streamed with fs.createReadStream({ start, end }) — it is NEVER
// loaded fully into memory (res.sendFile / Buffer concat are explicitly avoided).
//
// The HTML5 <audio> element drives this automatically: on seek it issues a new
// request with an updated Range header.

import { NextRequest, NextResponse } from "next/server";
import { Readable } from "stream";
import { createReadStream } from "fs";
import { stat } from "fs/promises";
import { db } from "@/lib/db";
import { resolveAudioPath, mimeFromExt } from "@/lib/storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;

  const song = await db.song.findUnique({ where: { id } });
  if (!song) {
    return NextResponse.json({ error: "Song not found" }, { status: 404 });
  }

  const filePath = resolveAudioPath(song.audioUrl);

  let stats;
  try {
    stats = await stat(filePath);
  } catch {
    return NextResponse.json(
      { error: "Audio file missing on disk" },
      { status: 404 },
    );
  }

  const fileSize = stats.size;
  const contentType = song.mimeType || mimeFromExt(song.audioUrl);

  // Parse the Range header. Format: "bytes=start-end" (end optional).
  const rangeHeader = req.headers.get("range");

  // Bump play count on the first (byte 0) request only — a seek produces many
  // partial requests and shouldn't each count as a play.
  if (rangeHeader && /^bytes=0-?$/i.test(rangeHeader.trim())) {
    db.song
      .update({ where: { id }, data: { playCount: { increment: 1 } } })
      .catch(() => {});
  } else if (!rangeHeader) {
    db.song
      .update({ where: { id }, data: { playCount: { increment: 1 } } })
      .catch(() => {});
  }

  // ----- No Range header: return the whole file as 200 (rare path) -----
  if (!rangeHeader) {
    const stream = createReadStream(filePath);
    const webStream = Readable.toWeb(stream) as ReadableStream<Uint8Array>;
    return new Response(webStream, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Accept-Ranges": "bytes",
        "Content-Length": String(fileSize),
        "Cache-Control": "public, max-age=3600",
        "Cross-Origin-Resource-Policy": "cross-origin",
      },
    });
  }

  // ----- Parse Range: bytes=start-end -----
  const match = rangeHeader.match(/bytes=(\d*)-(\d*)/);
  if (!match) {
    return new NextResponse("Invalid Range header", {
      status: 416,
      headers: { "Content-Range": `bytes */${fileSize}` },
    });
  }

  const startStr = match[1];
  const endStr = match[2];

  let start: number;
  let end: number;

  if (startStr === "" && endStr === "") {
    // "bytes=-" — invalid
    return new NextResponse("Invalid Range header", {
      status: 416,
      headers: { "Content-Range": `bytes */${fileSize}` },
    });
  }

  if (startStr === "") {
    // Suffix range: "bytes=-N" -> last N bytes
    const suffix = parseInt(endStr, 10);
    if (Number.isNaN(suffix) || suffix <= 0) {
      return new NextResponse("Invalid Range header", {
        status: 416,
        headers: { "Content-Range": `bytes */${fileSize}` },
      });
    }
    start = Math.max(0, fileSize - suffix);
    end = fileSize - 1;
  } else {
    start = parseInt(startStr, 10);
    end = endStr === "" ? fileSize - 1 : parseInt(endStr, 10);
    if (Number.isNaN(start) || Number.isNaN(end)) {
      return new NextResponse("Invalid Range header", {
        status: 416,
        headers: { "Content-Range": `bytes */${fileSize}` },
      });
    }
    if (start >= fileSize) {
      // Start position beyond the file — 416 Range Not Satisfiable.
      return new NextResponse("Range Not Satisfiable", {
        status: 416,
        headers: { "Content-Range": `bytes */${fileSize}` },
      });
    }
    if (end >= fileSize) end = fileSize - 1;
    if (end < start) end = start;
  }

  const chunkSize = end - start + 1;

  // Stream ONLY the requested byte slice — fs.createReadStream with bounds.
  // This is what makes seeking cheap: the OS reads just the needed bytes.
  const nodeStream = createReadStream(filePath, { start, end });

  const webStream = Readable.toWeb(nodeStream) as ReadableStream<Uint8Array>;

  return new Response(webStream, {
    status: 206,
    headers: {
      "Content-Range": `bytes ${start}-${end}/${fileSize}`,
      "Accept-Ranges": "bytes",
      "Content-Length": String(chunkSize),
      "Content-Type": contentType,
      "Cache-Control": "public, max-age=3600",
      "Cross-Origin-Resource-Policy": "cross-origin",
    },
  });
}
