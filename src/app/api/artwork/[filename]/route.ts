// GET /api/artwork/[filename] — serve a stored artwork image (with caching).
import { NextRequest, NextResponse } from "next/server";
import { readFile } from "fs/promises";
import path from "path";
import { resolveArtworkPath } from "@/lib/storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ filename: string }> },
) {
  const { filename } = await params;

  // Guard against path traversal — only allow a bare filename, no separators.
  const safe = path.basename(filename);
  if (safe !== filename || safe.includes("..")) {
    return NextResponse.json({ error: "Invalid filename" }, { status: 400 });
  }

  const ext = path.extname(safe).toLowerCase();
  const mime =
    ext === ".png"
      ? "image/png"
      : ext === ".webp"
        ? "image/webp"
        : "image/jpeg";

  let buf: Buffer;
  try {
    buf = await readFile(resolveArtworkPath(safe));
  } catch {
    return NextResponse.json({ error: "Artwork not found" }, { status: 404 });
  }

  return new NextResponse(buf, {
    status: 200,
    headers: {
      "Content-Type": mime,
      "Cache-Control": "public, max-age=86400, immutable",
      "Content-Length": String(buf.length),
    },
  });
}
