// Hope's Musicbox (mobile) — API client.
//
// Talks to the same REST backend as the web app. The backend base URL is
// configured in src/config.ts (defaults to the same origin in Expo web, or
// your deployed domain for native builds).
//
// Auth: the JWT is stored in expo-secure-store and sent as
// `Authorization: Bearer <token>` on every request. The backend also sets an
// httpOnly cookie, but native fetch doesn't share cookies with the browser,
// so the header is the source of truth on native.

import * as SecureStore from "expo-secure-store";
import type {
  SongDTO,
  ArtistDTO,
  AlbumDTO,
  PlaylistDTO,
  VocalistDTO,
  PlaylistWithSongsDTO,
  AlbumWithSongsDTO,
  Paginated,
  UploadResponse,
  LoginResponse,
} from "../types";
import { API_BASE_URL } from "../config";

const TOKEN_KEY = "musicbox_token";

let token: string | null = null;

export async function loadStoredToken(): Promise<string | null> {
  try {
    const t = await SecureStore.getItemAsync(TOKEN_KEY);
    token = t;
    return t;
  } catch {
    return null;
  }
}

export function setToken(t: string | null) {
  token = t;
  if (t) {
    SecureStore.setItemAsync(TOKEN_KEY, t).catch(() => {});
  } else {
    SecureStore.deleteItemAsync(TOKEN_KEY).catch(() => {});
  }
}

export function getToken(): string | null {
  return token;
}

class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const url = path.startsWith("http") ? path : `${API_BASE_URL}${path}`;
  const headers = new Headers(init.headers);
  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (
    init.body &&
    !(init.body instanceof FormData) &&
    !headers.has("Content-Type")
  ) {
    headers.set("Content-Type", "application/json");
  }

  const res = await fetch(url, { ...init, headers });
  if (!res.ok) {
    let msg = res.statusText;
    try {
      const j = await res.json();
      msg = j.error || msg;
    } catch {
      /* ignore */
    }
    throw new ApiError(msg, res.status);
  }
  if (res.status === 204) return undefined as T;
  const ct = res.headers.get("content-type") || "";
  if (!ct.includes("application/json")) return undefined as T;
  return (await res.json()) as T;
}

/** Build the absolute stream URL for a song (used by TrackPlayer / expo-av). */
export function streamUrl(songId: string): string {
  return `${API_BASE_URL}/api/songs/${songId}/stream`;
}

/** Build the absolute artwork URL from a stored relative path. */
export function artworkUrl(relPath: string | null | undefined): string | null {
  if (!relPath) return null;
  return `${API_BASE_URL}/api/artwork/${encodeURIComponent(relPath)}`;
}

export const api = {
  // auth
  login: (password: string) =>
    request<LoginResponse>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ password }),
    }),
  me: () => request<{ authenticated: boolean }>("/api/auth/me"),

  // songs
  songs: (
    params: {
      q?: string;
      page?: number;
      pageSize?: number;
      artistId?: string;
      albumId?: string;
      vocalistId?: string;
    } = {},
  ) => {
    const sp = new URLSearchParams();
    for (const [k, v] of Object.entries(params))
      if (v != null && v !== "") sp.set(k, String(v));
    const qs = sp.toString();
    return request<Paginated<SongDTO>>(`/api/songs${qs ? `?${qs}` : ""}`);
  },
  song: (id: string) => request<SongDTO>(`/api/songs/${id}`),
  updateSong: (
    id: string,
    data: {
      title?: string;
      artist?: string;
      album?: string;
      albumArtist?: string;
      releaseYear?: number | null;
      trackNumber?: number;
      vocalists?: string[];
    },
  ) =>
    request<SongDTO>(`/api/songs/${id}`, {
      method: "PATCH",
      body: JSON.stringify(data),
    }),
  deleteSong: (id: string) =>
    request<{ ok: boolean }>(`/api/songs/${id}`, { method: "DELETE" }),

  // albums
  albums: (q?: string) =>
    request<{ items: AlbumDTO[] }>(
      `/api/albums${q ? `?q=${encodeURIComponent(q)}` : ""}`,
    ),
  album: (id: string) => request<AlbumWithSongsDTO>(`/api/albums/${id}`),
  deleteAlbum: (id: string) =>
    request<{ ok: boolean }>(`/api/albums/${id}`, { method: "DELETE" }),

  // artists
  artists: (q?: string) =>
    request<{ items: ArtistDTO[] }>(
      `/api/artists${q ? `?q=${encodeURIComponent(q)}` : ""}`,
    ),
  artist: (id: string) =>
    request<ArtistDTO & { albums: AlbumDTO[]; songs: SongDTO[] }>(
      `/api/artists/${id}`,
    ),

  // vocalists
  vocalists: (q?: string) =>
    request<{ items: VocalistDTO[] }>(
      `/api/vocalists${q ? `?q=${encodeURIComponent(q)}` : ""}`,
    ),
  vocalist: (id: string) =>
    request<
      VocalistDTO & {
        songs: SongDTO[];
        albums: (AlbumDTO & { artistName: string | null })[];
      }
    >(`/api/vocalists/${id}`),

  // playlists
  playlists: (q?: string) =>
    request<{ items: PlaylistDTO[] }>(
      `/api/playlists${q ? `?q=${encodeURIComponent(q)}` : ""}`,
    ),
  playlist: (id: string) =>
    request<PlaylistWithSongsDTO>(`/api/playlists/${id}`),
  createPlaylist: (data: { name: string; description?: string }) =>
    request<PlaylistDTO>("/api/playlists", {
      method: "POST",
      body: JSON.stringify(data),
    }),
  deletePlaylist: (id: string) =>
    request<{ ok: boolean }>(`/api/playlists/${id}`, { method: "DELETE" }),
  addSongToPlaylist: (playlistId: string, songId: string) =>
    request<PlaylistWithSongsDTO>(`/api/playlists/${playlistId}/songs`, {
      method: "POST",
      body: JSON.stringify({ songId }),
    }),
  removeSongFromPlaylist: (playlistId: string, songId: string) =>
    request<PlaylistWithSongsDTO>(
      `/api/playlists/${playlistId}/songs?songId=${encodeURIComponent(songId)}`,
      { method: "DELETE" },
    ),

  // stats
  stats: () =>
    request<{
      counts: {
        songs: number;
        albums: number;
        artists: number;
        playlists: number;
        vocalists: number;
      };
      recentSongs: SongDTO[];
      recentAlbums: AlbumDTO[];
      recentPlaylists: PlaylistDTO[];
      topSongs: SongDTO[];
      topVocalists: VocalistDTO[];
    }>("/api/stats"),
};

export { ApiError };
