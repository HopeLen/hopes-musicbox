// Hope's Musicbox — frontend API client
// Thin fetch wrapper that sends the JWT (from memory + cookie) and throws on errors.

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
} from "@/lib/types";

class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

let token: string | null = null;
export function setToken(t: string | null) {
  token = t;
}
export function getToken(): string | null {
  return token;
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (
    init.body &&
    !(init.body instanceof FormData) &&
    !headers.has("Content-Type")
  ) {
    headers.set("Content-Type", "application/json");
  }
  const res = await fetch(path, { ...init, headers, credentials: "include" });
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

export const api = {
  // auth
  login: (password: string) =>
    request<LoginResponse>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ password }),
    }),
  me: () => request<{ authenticated: boolean }>("/api/auth/me"),

  // upload (file)
  upload: (file: File, meta?: Record<string, string>, vocalists?: string[]) => {
    const fd = new FormData();
    fd.append("file", file);
    if (meta) for (const [k, v] of Object.entries(meta)) if (v) fd.append(k, v);
    if (vocalists)
      for (const v of vocalists) if (v.trim()) fd.append("vocalists", v.trim());
    return request<UploadResponse>("/api/upload", { method: "POST", body: fd });
  },

  // import from YouTube
  importYoutube: (data: {
    url: string;
    title?: string;
    artist?: string;
    album?: string;
    albumArtist?: string;
    releaseYear?: number;
    trackNumber?: number;
    vocalists?: string[];
  }) =>
    request<UploadResponse>("/api/import/youtube", {
      method: "POST",
      body: JSON.stringify(data),
    }),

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
  streamUrl: (id: string) => `/api/songs/${id}/stream`,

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

  // albums
  albums: (q?: string) =>
    request<{ items: AlbumDTO[] }>(
      `/api/albums${q ? `?q=${encodeURIComponent(q)}` : ""}`,
    ),
  album: (id: string) => request<AlbumWithSongsDTO>(`/api/albums/${id}`),
  createAlbum: (data: {
    title: string;
    releaseYear?: number;
    artistName?: string;
    imageUrl?: string;
  }) =>
    request<AlbumDTO>("/api/albums", {
      method: "POST",
      body: JSON.stringify(data),
    }),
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
  updatePlaylist: (
    id: string,
    data: { name?: string; description?: string; imageUrl?: string },
  ) =>
    request<PlaylistWithSongsDTO>(`/api/playlists/${id}`, {
      method: "PATCH",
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
      {
        method: "DELETE",
      },
    ),
  reorderPlaylist: (playlistId: string, order: string[]) =>
    request<PlaylistWithSongsDTO>(`/api/playlists/${playlistId}/songs`, {
      method: "PUT",
      body: JSON.stringify({ order }),
    }),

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
