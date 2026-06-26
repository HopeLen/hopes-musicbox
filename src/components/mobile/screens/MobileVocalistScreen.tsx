"use client";

// Hope's Musicbox (mobile preview) — Vocalist detail screen.

import { useEffect, useState } from "react";
import { api } from "@/lib/api/client";
import { useMobileNav } from "@/store/mobileNavStore";
import { usePlayerStore } from "@/store/playerStore";
import { ArtworkImage } from "@/components/musicbox/ArtworkImage";
import type { SongDTO, AlbumDTO } from "@/lib/types";
import { Play, Mic2 } from "lucide-react";

type VocalistDetail = {
  id: string;
  name: string;
  songCount?: number;
  songs: SongDTO[];
  albums: (AlbumDTO & { artistName: string | null })[];
};

export function MobileVocalistScreen({ id }: { id: string }) {
  const push = useMobileNav((s) => s.push);
  const [vocalist, setVocalist] = useState<VocalistDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const playQueue = usePlayerStore((s) => s.playQueue);

  useEffect(() => {
    api
      .vocalist(id)
      .then(setVocalist as (v: VocalistDetail) => void)
      .finally(() => setLoading(false));
  }, [id]);

  if (loading)
    return (
      <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
        Loading…
      </div>
    );
  if (!vocalist)
    return (
      <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
        Not found
      </div>
    );

  return (
    <div className="px-4 pt-4">
      <div className="mx-auto flex h-40 w-40 items-center justify-center rounded-full bg-gradient-to-br from-primary/40 to-purple-950/60">
        <Mic2 className="h-16 w-16 text-white/70" />
      </div>
      <div className="mt-4 text-center text-[11px] font-bold uppercase tracking-widest text-primary">
        Vocalist
      </div>
      <h1 className="mt-1 text-center text-2xl font-bold">{vocalist.name}</h1>
      <p className="mt-1 text-center text-[13px] text-muted-foreground">
        {vocalist.songs.length} song{vocalist.songs.length !== 1 ? "s" : ""}
        {vocalist.albums.length > 0
          ? ` · ${vocalist.albums.length} album${vocalist.albums.length !== 1 ? "s" : ""}`
          : ""}
      </p>
      {vocalist.songs.length > 0 && (
        <button
          onClick={() => playQueue(vocalist.songs, 0)}
          className="mx-auto mt-4 flex items-center gap-2 rounded-full bg-primary px-7 py-2.5 text-[15px] font-bold text-black active:opacity-80"
        >
          <Play className="h-5 w-5 translate-x-[1px] fill-current" /> Play
        </button>
      )}

      {vocalist.albums.length > 0 && (
        <section className="mt-6">
          <h2 className="mb-2 text-lg font-bold">Appears on</h2>
          <div className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-1">
            {vocalist.albums.map((a) => (
              <div
                key={a.id}
                className="w-32 shrink-0"
                onClick={() => push({ name: "album", id: a.id })}
              >
                <ArtworkImage
                  src={
                    a.imageUrl
                      ? `/api/artwork/${encodeURIComponent(a.imageUrl)}`
                      : null
                  }
                  alt={a.title}
                  seed={a.id}
                  className="aspect-square w-full"
                  rounded="rounded-md"
                />
                <div className="clamp-1 mt-1 text-[12px] font-semibold">
                  {a.title}
                </div>
                <div className="clamp-1 text-[10px] text-muted-foreground">
                  {a.artistName ?? "Unknown"}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {vocalist.songs.length > 0 && (
        <section className="mt-6">
          <h2 className="mb-2 text-lg font-bold">Songs</h2>
          <div className="overflow-hidden rounded-lg bg-white/[0.03]">
            {vocalist.songs.map((song, i) => (
              <SongRow
                key={song.id}
                song={song}
                index={i}
                queue={vocalist.songs}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

function SongRow({
  song,
  index,
  queue,
}: {
  song: SongDTO;
  index: number;
  queue: SongDTO[];
}) {
  const playSong = usePlayerStore((s) => s.playSong);
  const togglePlay = usePlayerStore((s) => s.togglePlay);
  const currentSong = usePlayerStore((s) => s.currentSong);
  const isPlaying = usePlayerStore((s) => s.isPlaying);
  const isCurrent = currentSong?.id === song.id;
  const playingNow = isCurrent && isPlaying;
  return (
    <button
      onClick={() => (isCurrent ? togglePlay() : playSong(song, queue))}
      className={`flex w-full items-center gap-3 px-3 py-2 text-left active:bg-white/5 ${isCurrent ? "bg-primary/10" : ""}`}
    >
      <span className="w-5 text-center text-[12px] tabular-nums text-muted-foreground">
        {playingNow ? (
          <span className="flex items-end justify-center gap-[2px]">
            <span className="eq-bar" />
            <span className="eq-bar" />
            <span className="eq-bar" />
          </span>
        ) : (
          index + 1
        )}
      </span>
      <div className="min-w-0 flex-1">
        <div
          className={`clamp-1 text-[14px] font-semibold ${isCurrent ? "text-primary" : ""}`}
        >
          {song.title}
        </div>
        <div className="clamp-1 text-[11px] text-muted-foreground">
          {song.artist?.name ?? "Unknown"}
        </div>
      </div>
      <span className="text-[11px] tabular-nums text-muted-foreground">
        {Math.floor(song.duration / 60)}:
        {String(song.duration % 60).padStart(2, "0")}
      </span>
    </button>
  );
}
