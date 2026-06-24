// POST /api/upload  (Protected)
// Accepts multipart/form-data:
//   - file:        the audio file (required)
//   - title:       optional override (falls back to ID3 title, then filename)
//   - artist:      optional override
//   - album:       optional override
//   - albumArtist: optional
//   - releaseYear: optional
//   - trackNumber: optional
//   - vocalists:   optional — repeatable field OR comma/newline-separated string
//                  (e.g. "Vocalist A,Vocalist B" or multiple "vocalists" fields)
//
// Uses music-metadata to parse the uploaded buffer and auto-extract
// Title / Artist / Album / Duration / embedded cover art. Saves audio to
// MUSICBOX_AUDIO_DIR and cover art to MUSICBOX_ARTWORK_DIR, then writes a
// Song row (plus Artist/Album/Vocalist rows + junctions as needed).

import { NextRequest, NextResponse } from 'next/server'
import { isAuthorizedFlex } from '@/lib/auth'
import { createSongFromBuffer } from '@/lib/createSong'
import type { UploadResponse } from '@/lib/types'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
// Allow large uploads — audio files can be many MB.
export const maxDuration = 120

/** Collect all `vocalists` form values, supporting comma/newline separation. */
function collectVocalists(form: FormData): string[] {
  const raw: string[] = []
  form.getAll('vocalists').forEach((v) => {
    if (typeof v === 'string') raw.push(v)
  })
  // Also accept a single comma-separated field for convenience.
  const flat = raw
    .join(',')
    .split(/[,\n]/)
    .map((s) => s.trim())
    .filter(Boolean)
  return flat
}

export async function POST(req: NextRequest) {
  if (!isAuthorizedFlex(req)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  let form: FormData
  try {
    form = await req.formData()
  } catch {
    return NextResponse.json({ error: 'Expected multipart/form-data' }, { status: 400 })
  }

  const file = form.get('file')
  if (!file || !(file instanceof File)) {
    return NextResponse.json({ error: 'Audio file is required (field "file")' }, { status: 400 })
  }

  const arrayBuf = await file.arrayBuffer()
  const buffer = Buffer.from(arrayBuf)

  const explicitYearRaw = (form.get('releaseYear') as string | null)?.trim() || ''
  const explicitTrackRaw = (form.get('trackNumber') as string | null)?.trim() || ''

  try {
    const result = await createSongFromBuffer({
      buffer,
      filename: file.name,
      mimeType: file.type || undefined,
      title: (form.get('title') as string | null) || undefined,
      artist: (form.get('artist') as string | null) || undefined,
      album: (form.get('album') as string | null) || undefined,
      albumArtist: (form.get('albumArtist') as string | null) || undefined,
      releaseYear: /^\d{4}$/.test(explicitYearRaw) ? parseInt(explicitYearRaw, 10) : undefined,
      trackNumber: /^\d+$/.test(explicitTrackRaw) ? parseInt(explicitTrackRaw, 10) : undefined,
      vocalistNames: collectVocalists(form),
    })

    return NextResponse.json<UploadResponse>(result, { status: 201 })
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : 'Upload failed' },
      { status: 500 },
    )
  }
}
