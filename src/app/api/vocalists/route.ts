// GET /api/vocalists — list vocalists (optional ?q=)
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { serializeVocalist } from "@/lib/serialize";
import type { VocalistDTO } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const q = (url.searchParams.get("q") || "").trim();

  const vocalists = await db.vocalist.findMany({
    where: q ? { name: { contains: q } } : undefined,
    orderBy: { name: "asc" },
  });

  // Attach song counts in a single pass.
  const ids = vocalists.map((v) => v.id);
  const counts = await db.songOnVocalist.groupBy({
    by: ["vocalistId"],
    where: { vocalistId: { in: ids } },
    _count: { _all: true },
  });
  const map = new Map(counts.map((c) => [c.vocalistId, c._count._all]));

  const items: VocalistDTO[] = vocalists.map((v) =>
    serializeVocalist(v, { songCount: map.get(v.id) ?? 0 }),
  );
  return NextResponse.json({ items });
}
