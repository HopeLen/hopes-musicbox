// Hope's Musicbox — Artwork URL helper
// Stored artwork paths are relative filenames served by /api/artwork/:filename.

import type {
  SongDTO,
  AlbumDTO,
  PlaylistDTO,
  ArtistDTO,
  VocalistDTO,
} from "@/lib/types";

const FALLBACK_GRADIENTS = [
  "from-purple-500/30 to-fuchsia-800/40",
  "from-violet-500/30 to-purple-800/40",
  "from-fuchsia-500/30 to-pink-700/40",
  "from-indigo-500/30 to-purple-800/40",
  "from-rose-500/30 to-purple-800/40",
  "from-amber-500/30 to-fuchsia-800/40",
];

export function artworkUrl(relPath: string | null | undefined): string | null {
  if (!relPath) return null;
  return `/api/artwork/${encodeURIComponent(relPath)}`;
}

export function pickGradient(seed: string): string {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  return FALLBACK_GRADIENTS[h % FALLBACK_GRADIENTS.length];
}

export function songArtwork(song: SongDTO): string | null {
  return artworkUrl(song.album?.imageUrl);
}

export function albumArtwork(album: AlbumDTO): string | null {
  return artworkUrl(album.imageUrl);
}

export function playlistArtwork(p: PlaylistDTO): string | null {
  return artworkUrl(p.imageUrl);
}

export function artistArtwork(a: ArtistDTO): string | null {
  return artworkUrl(a.imageUrl);
}

export function vocalistArtwork(v: VocalistDTO): string | null {
  return artworkUrl(v.imageUrl);
}
