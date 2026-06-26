// Hope's Musicbox — Prisma model -> DTO serializers
// Keeps the API response shape consistent with the @/lib/types contract that the
// frontend (and a future React Native app) depends on.
// Vocalists are threaded through every song payload so the UI can show/sort by
// guest vocalists without an extra round-trip.

import type {
  Song,
  Artist,
  Album,
  Playlist,
  Vocalist,
  SongOnAlbum,
  SongOnPlaylist,
  SongOnVocalist,
  Prisma,
} from "@prisma/client";
import type {
  SongDTO,
  ArtistDTO,
  AlbumDTO,
  PlaylistDTO,
  VocalistDTO,
  AlbumTrackDTO,
  PlaylistTrackDTO,
  AlbumWithSongsDTO,
  PlaylistWithSongsDTO,
} from "./types";

export function serializeArtist(
  a: Artist,
  counts?: { songCount?: number; albumCount?: number },
): ArtistDTO {
  return {
    id: a.id,
    name: a.name,
    imageUrl: a.imageUrl ?? null,
    songCount: counts?.songCount,
    albumCount: counts?.albumCount,
  };
}

export function serializeVocalist(
  v: Vocalist,
  counts?: { songCount?: number },
): VocalistDTO {
  return {
    id: v.id,
    name: v.name,
    imageUrl: v.imageUrl ?? null,
    songCount: counts?.songCount,
  };
}

export function serializeAlbum(
  a: Album & { artist?: Artist | null; songs?: SongOnAlbum[] },
  counts?: { songCount?: number },
): AlbumDTO {
  return {
    id: a.id,
    title: a.title,
    releaseYear: a.releaseYear ?? null,
    imageUrl: a.imageUrl ?? null,
    artistId: a.artistId ?? null,
    artist: a.artist ? serializeArtist(a.artist) : null,
    songCount: counts?.songCount ?? a.songs?.length,
  };
}

type SongWithRelations = Song & {
  artist?: Artist | null;
  albums?: (SongOnAlbum & { album: Album })[];
  vocalists?: (SongOnVocalist & { vocalist: Vocalist })[];
};

export function serializeSong(s: SongWithRelations): SongDTO {
  return {
    id: s.id,
    title: s.title,
    duration: s.duration,
    audioUrl: s.audioUrl,
    mimeType: s.mimeType,
    playCount: s.playCount,
    createdAt: s.createdAt.toISOString(),
    artistId: s.artistId ?? null,
    artist: s.artist ? serializeArtist(s.artist) : null,
    album:
      s.albums && s.albums.length > 0
        ? serializeAlbum(s.albums[0].album)
        : null,
    vocalists: s.vocalists?.map((sov) => serializeVocalist(sov.vocalist)) ?? [],
  };
}

export function serializePlaylist(
  p: Playlist,
  counts?: { songCount?: number },
): PlaylistDTO {
  return {
    id: p.id,
    name: p.name,
    description: p.description ?? null,
    imageUrl: p.imageUrl ?? null,
    songCount: counts?.songCount,
    createdAt: p.createdAt.toISOString(),
  };
}

export function serializeAlbumWithSongs(
  a: Album & {
    artist?: Artist | null;
    songs: (SongOnAlbum & {
      song: Song & {
        artist?: Artist | null;
        vocalists?: (SongOnVocalist & { vocalist: Vocalist })[];
      };
    })[];
  },
): AlbumWithSongsDTO {
  const tracks: AlbumTrackDTO[] = a.songs
    .map((soa) => ({
      song: serializeSong({
        ...soa.song,
        artist: soa.song.artist ?? null,
        albums: [],
        vocalists: soa.song.vocalists ?? [],
      }),
      trackNumber: soa.trackNumber,
    }))
    .sort((x, y) => x.trackNumber - y.trackNumber);
  return {
    ...serializeAlbum(a, { songCount: tracks.length }),
    songs: tracks,
  };
}

export function serializePlaylistWithSongs(
  p: Playlist & {
    songs: (SongOnPlaylist & {
      song: Song & {
        artist?: Artist | null;
        vocalists?: (SongOnVocalist & { vocalist: Vocalist })[];
      };
    })[];
  },
): PlaylistWithSongsDTO {
  const tracks: PlaylistTrackDTO[] = p.songs
    .map((sop) => ({
      song: serializeSong({
        ...sop.song,
        artist: sop.song.artist ?? null,
        albums: [],
        vocalists: sop.song.vocalists ?? [],
      }),
      order: sop.order,
    }))
    .sort((x, y) => x.order - y.order);
  return {
    ...serializePlaylist(p, { songCount: tracks.length }),
    songs: tracks,
  };
}

/** Common Prisma include for songs with their artist + first album + vocalists. */
export const songInclude = {
  artist: true,
  albums: { include: { album: true }, take: 1 },
  vocalists: { include: { vocalist: true } },
} satisfies Prisma.SongInclude;

export const albumWithSongsInclude = {
  artist: true,
  songs: {
    include: {
      song: {
        include: { artist: true, vocalists: { include: { vocalist: true } } },
      },
    },
    orderBy: { trackNumber: "asc" as const },
  },
} satisfies Prisma.AlbumInclude;

export const playlistWithSongsInclude = {
  songs: {
    include: {
      song: {
        include: { artist: true, vocalists: { include: { vocalist: true } } },
      },
    },
    orderBy: { order: "asc" as const },
  },
} satisfies Prisma.PlaylistInclude;
