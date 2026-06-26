"use client";

// Hope's Musicbox — Album detail view.
// Hero header (cover, title, artist, year) + song table + big play button.

import { useEffect, useState } from "react";
import { api } from "@/lib/api/client";
import { useUIStore } from "@/store/uiStore";
import { usePlayerStore } from "@/store/playerStore";
import { useAddToPlaylist } from "@/store/addToPlaylistStore";
import { useAuthStore } from "@/store/authStore";
import type { AlbumWithSongsDTO } from "@/lib/types";
import { albumArtwork } from "@/lib/api/artwork";
import { ArtworkImage } from "@/components/musicbox/ArtworkImage";
import { SongRow } from "@/components/musicbox/SongRow";
import { EmptyState } from "./shared";
import { Button } from "@/components/ui/button";
import { Play, Pause, Clock, Disc3, ChevronLeft } from "lucide-react";
import { cn } from "@/lib/utils";

export function AlbumView({ id }: { id: string }) {
  const go = useUIStore((s) => s.go);
  const back = useUIStore((s) => s.back);
  const playQueue = usePlayerStore((s) => s.playQueue);
  const togglePlay = usePlayerStore((s) => s.togglePlay);
  const currentSong = usePlayerStore((s) => s.currentSong);
  const isPlaying = usePlayerStore((s) => s.isPlaying);
  const queue = usePlayerStore((s) => s.queue);
  const authStatus = useAuthStore((s) => s.status);

  const [album, setAlbum] = useState<AlbumWithSongsDTO | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    api
      .album(id)
      .then((a) => {
        if (!cancelled) {
          setAlbum(a);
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
        <div className="flex flex-col gap-6 sm:flex-row sm:items-end">
          <div className="h-48 w-48 animate-pulse rounded-md bg-white/5" />
          <div className="flex-1 space-y-3">
            <div className="h-4 w-20 animate-pulse rounded bg-white/5" />
            <div className="h-10 w-64 animate-pulse rounded bg-white/5" />
            <div className="h-4 w-40 animate-pulse rounded bg-white/5" />
          </div>
        </div>
        <div className="space-y-2">
          {Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              className="h-14 animate-pulse rounded-md bg-white/[0.03]"
            />
          ))}
        </div>
      </div>
    );
  }

  if (!album) {
    return (
      <EmptyState
        icon={<Disc3 className="h-8 w-8" />}
        title="Album not found"
      />
    );
  }

  const songs = album.songs.map((t) => t.song);
  const isAlbumPlaying =
    songs.length > 0 &&
    songs.some((s) => s.id === currentSong?.id) &&
    queue.length === songs.length &&
    isPlaying;

  const handlePlay = () => {
    if (
      songs.some((s) => s.id === currentSong?.id) &&
      queue.length === songs.length
    ) {
      togglePlay();
    } else if (songs[0]) {
      playQueue(songs, 0);
    }
  };

  return (
    <div className="mbx-fade-in space-y-6">
      <button
        onClick={back}
        className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ChevronLeft className="h-4 w-4" /> Back
      </button>

      {/* Hero */}
      <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-end">
        <ArtworkImage
          src={albumArtwork(album)}
          alt={album.title}
          seed={album.id}
          className="h-48 w-48 shadow-2xl sm:h-56 sm:w-56"
          rounded="rounded-md"
        />
        <div className="flex-1 text-center sm:text-left">
          <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Album
          </div>
          <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-5xl">
            {album.title}
          </h1>
          <div className="mt-3 flex flex-wrap items-center justify-center gap-2 text-sm text-muted-foreground sm:justify-start">
            {album.artist && (
              <button
                onClick={() => go({ name: "artist", id: album.artist!.id })}
                className="font-medium text-foreground hover:underline"
              >
                {album.artist.name}
              </button>
            )}
            {album.releaseYear && <span>· {album.releaseYear}</span>}
            <span>
              · {songs.length} song{songs.length !== 1 ? "s" : ""}
            </span>
          </div>
        </div>
      </div>

      {/* Actions */}
      <div className="flex items-center gap-3">
        <Button
          onClick={handlePlay}
          disabled={songs.length === 0}
          size="lg"
          className="h-12 w-12 rounded-full p-0"
          aria-label={isAlbumPlaying ? "Pause" : "Play album"}
        >
          {isAlbumPlaying ? (
            <Pause className="h-5 w-5 fill-current" />
          ) : (
            <Play className="h-5 w-5 translate-x-[1px] fill-current" />
          )}
        </Button>
      </div>

      {/* Song list */}
      {songs.length === 0 ? (
        <EmptyState
          icon={<Disc3 className="h-8 w-8" />}
          title="This album has no songs"
        />
      ) : (
        <div className="rounded-lg bg-white/[0.02] p-2">
          <div className="mb-1 grid grid-cols-[auto_1fr_auto] items-center gap-3 border-b border-white/5 px-2 pb-2 text-xs uppercase tracking-wider text-muted-foreground">
            <span className="w-10 text-center">#</span>
            <span>Title</span>
            <Clock className="h-3.5 w-3.5" />
          </div>
          {songs.map((song, i) => (
            <SongRow
              key={song.id}
              song={song}
              index={i + 1}
              queue={songs}
              onAddToPlaylist={(s) => useAddToPlaylist.getState().open(s)}
              canEdit={authStatus === "authenticated"}
              canDelete={false}
            />
          ))}
        </div>
      )}
    </div>
  );
}
