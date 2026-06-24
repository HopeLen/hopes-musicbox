// Hope's Musicbox — Shared TypeScript types
// Equivalent to @hopes-musicbox/shared/src/types.ts in the Turborepo design.
// Imported as @/lib/types by both frontend and backend.

export interface SongDTO {
  id: string;
  title: string;
  duration: number; // seconds
  audioUrl: string; // relative path
  mimeType: string;
  playCount: number;
  createdAt: string;
  artistId: string | null;
  artist?: ArtistDTO | null;
  album?: AlbumDTO | null;
  vocalists?: VocalistDTO[];
}

export interface ArtistDTO {
  id: string;
  name: string;
  imageUrl: string | null;
  songCount?: number;
  albumCount?: number;
}

export interface VocalistDTO {
  id: string;
  name: string;
  imageUrl: string | null;
  songCount?: number;
}

export interface AlbumDTO {
  id: string;
  title: string;
  releaseYear: number | null;
  imageUrl: string | null;
  artistId: string | null;
  artist?: ArtistDTO | null;
  songCount?: number;
}

export interface PlaylistDTO {
  id: string;
  name: string;
  description: string | null;
  imageUrl: string | null;
  songCount?: number;
  createdAt: string;
}

export interface PlaylistWithSongsDTO extends PlaylistDTO {
  songs: PlaylistTrackDTO[];
}

export interface AlbumWithSongsDTO extends AlbumDTO {
  songs: AlbumTrackDTO[];
}

export interface PlaylistTrackDTO {
  song: SongDTO;
  order: number;
}

export interface AlbumTrackDTO {
  song: SongDTO;
  trackNumber: number;
}

export interface LoginResponse {
  token: string;
  expiresAt: number;
}

export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  hasMore: boolean;
}

export interface UploadResponse {
  song: SongDTO;
  artist?: ArtistDTO;
  album?: AlbumDTO;
}

// Player store contract (used by Zustand store on the frontend)
export interface PlayerState {
  currentSong: SongDTO | null;
  queue: SongDTO[];
  queueIndex: number;
  isPlaying: boolean;
  progress: number; // seconds played
  duration: number; // seconds
  volume: number; // 0..1
  repeat: 'off' | 'all' | 'one';
  shuffle: boolean;
}
