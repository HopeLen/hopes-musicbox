"use client";

// Hope's Musicbox — Artist detail view.
// Hero (avatar + name + counts) + their albums grid + top songs.

import { useEffect, useState } from "react";
import { api } from "@/lib/api/client";
import { useUIStore } from "@/store/uiStore";
import { useAddToPlaylist } from "@/store/addToPlaylistStore";
import type { ArtistDTO, AlbumDTO, SongDTO } from "@/lib/types";
import { AlbumCard } from "@/components/musicbox/AlbumCard";
import { SongRow } from "@/components/musicbox/SongRow";
import { CardGrid, EmptyState, SectionHeader } from "./shared";
import { Button } from "@/components/ui/button";
import { Play, User2, ChevronLeft, Music2 } from "lucide-react";

type ArtistDetail = ArtistDTO & { albums: AlbumDTO[]; songs: SongDTO[] };

export function ArtistView({ id }: { id: string }) {
  const go = useUIStore((s) => s.go);
  const back = useUIStore((s) => s.back);

  const [artist, setArtist] = useState<ArtistDetail | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    api
      .artist(id)
      .then((a: ArtistDetail) => {
        if (!cancelled) {
          setArtist(a);
          setLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [id]);

  if (loading) {
    return (
      <div className="mbx-fade-in space-y-6">
        <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-end">
          <div className="h-48 w-48 animate-pulse rounded-full bg-white/5" />
          <div className="h-10 w-48 animate-pulse rounded bg-white/5" />
        </div>
      </div>
    );
  }

  if (!artist) {
    return (
      <EmptyState
        icon={<User2 className="h-8 w-8" />}
        title="Artist not found"
      />
    );
  }

  const playAll = () => {
    if (artist?.songs[0]) usePlayerStore.getState().playQueue(artist.songs, 0);
  };

  const playAlbum = async (album: AlbumDTO) => {
    const a = await api.album(album.id);
    const list = a.songs.map((t) => t.song);
    if (list[0]) usePlayerStore.getState().playQueue(list, 0);
  };

  return (
    <div className="mbx-fade-in space-y-8">
      <button
        onClick={back}
        className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ChevronLeft className="h-4 w-4" /> Back
      </button>

      {/* Hero */}
      <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-end">
        <div className="flex h-48 w-48 items-center justify-center rounded-full bg-gradient-to-br from-primary/40 to-purple-950/60 shadow-2xl sm:h-56 sm:w-56">
          <User2 className="h-20 w-20 text-white/60" />
        </div>
        <div className="flex-1 text-center sm:text-left">
          <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Artist
          </div>
          <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-5xl">
            {artist.name}
          </h1>
          <div className="mt-3 text-sm text-muted-foreground">
            {artist.albumCount ?? artist.albums.length} album
            {(artist.albumCount ?? artist.albums.length) !== 1
              ? "s"
              : ""} · {artist.songCount ?? artist.songs.length} song
            {(artist.songCount ?? artist.songs.length) !== 1 ? "s" : ""}
          </div>
        </div>
      </div>

      {artist.songs.length > 0 && (
        <div className="flex items-center gap-3">
          <Button
            onClick={playAll}
            size="lg"
            className="h-12 w-12 rounded-full p-0"
            aria-label="Play artist"
          >
            <Play className="h-5 w-5 translate-x-[1px] fill-current" />
          </Button>
        </div>
      )}

      {artist.albums.length > 0 && (
        <section>
          <SectionHeader title="Albums" />
          <CardGrid>
            {artist.albums.map((album) => (
              <AlbumCard
                key={album.id}
                album={album}
                onOpen={(a) => go({ name: "album", id: a.id })}
                onPlay={playAlbum}
              />
            ))}
          </CardGrid>
        </section>
      )}

      {artist.songs.length > 0 && (
        <section>
          <SectionHeader title="Songs" />
          <div className="rounded-lg bg-white/[0.02] p-2">
            {artist.songs.map((song, i) => (
              <SongRow
                key={song.id}
                song={song}
                index={i + 1}
                queue={artist.songs}
                onAddToPlaylist={(s) => useAddToPlaylist.getState().open(s)}
                canDelete={false}
              />
            ))}
          </div>
        </section>
      )}

      {artist.albums.length === 0 && artist.songs.length === 0 && (
        <EmptyState
          icon={<Music2 className="h-8 w-8" />}
          title="No music from this artist yet"
        />
      )}
    </div>
  );
}

import { usePlayerStore } from "@/store/playerStore";
