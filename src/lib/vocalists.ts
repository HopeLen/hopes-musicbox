// Hope's Musicbox — Vocalist upsert helper
// Shared by the upload, youtube-import, and song-edit routes. Accepts a list of
// vocalist names, upserts each (case-insensitive unique), and returns their ids.

import { db } from '@/lib/db'

export async function upsertVocalistsByName(names: string[]): Promise<string[]> {
  const cleaned = Array.from(
    new Set(
      names
        .map((n) => n.trim())
        .filter((n) => n.length > 0),
    ),
  )
  if (cleaned.length === 0) return []
  const ids: string[] = []
  for (const name of cleaned) {
    const v = await db.vocalist.upsert({
      where: { name },
      update: {},
      create: { name },
    })
    ids.push(v.id)
  }
  return ids
}

/** Sync a song's vocalists to exactly match the given list of vocalist ids. */
export async function syncSongVocalists(songId: string, vocalistIds: string[]): Promise<void> {
  await db.songOnVocalist.deleteMany({ where: { songId } })
  if (vocalistIds.length > 0) {
    await db.$transaction(
      vocalistIds.map((vocalistId) =>
        db.songOnVocalist.upsert({
          where: { songId_vocalistId: { songId, vocalistId } },
          update: {},
          create: { songId, vocalistId },
        }),
      ),
    )
  }
}
