"use client";

// Hope's Musicbox — Vocalist detail view.
// Shows every song a (often guest) vocalist appears on, plus the albums those
// songs come from. Built for the Touhou-circle use case where one vocalist
// sings across many different circles/albums.

import { useEffect, useState } from "react";
import { api } from "@/lib/api/client";
import { useUIStore } from "@/store/uiStore";
import { usePlayerStore } from "@/store/playerStore";
import { useAddToPlaylist } from "@/store/addToPlaylistStore";
import type { SongDTO, AlbumDTO, VocalistDTO } from "@/lib/types";
import { AlbumCard } from "@/components/musicbox/AlbumCard";
import { SongRow } from "@/components/musicbox/SongRow";
import { CardGrid, EmptyState, SectionHeader } from "./shared";
import { Button } from "@/components/ui/button";
import { Play, Mic2, ChevronLeft } from "lucide-react";

type VocalistDetail = VocalistDTO & {
  songs: SongDTO[];
  albums: (AlbumDTO & { artistName: string | null })[];
};

export function VocalistView({ id }: { id: string }) {
  const go = useUIStore((s) => s.go);
  const back = useUIStore((s) => s.back);

  const [vocalist, setVocalist] = useState<VocalistDetail | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    api
      .vocalist(id)
      .then((v: VocalistDetail) => {
        if (!cancelled) {
          setVocalist(v);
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

  if (!vocalist) {
    return (
      <EmptyState
        icon={<Mic2 className="h-8 w-8" />}
        title="Vocalist not found"
      />
    );
  }

  const playAll = () => {
    if (vocalist.songs[0])
      usePlayerStore.getState().playQueue(vocalist.songs, 0);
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
          <Mic2 className="h-20 w-20 text-white/60" />
        </div>
        <div className="flex-1 text-center sm:text-left">
          <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Vocalist
          </div>
          <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-5xl">
            {vocalist.name}
          </h1>
          <div className="mt-3 text-sm text-muted-foreground">
            {vocalist.songs.length} song{vocalist.songs.length !== 1 ? "s" : ""}
            {vocalist.albums.length > 0
              ? ` · ${vocalist.albums.length} album${vocalist.albums.length !== 1 ? "s" : ""}`
              : ""}
          </div>
        </div>
      </div>

      {vocalist.songs.length > 0 && (
        <div className="flex items-center gap-3">
          <Button
            onClick={playAll}
            size="lg"
            className="h-12 w-12 rounded-full p-0"
            aria-label="Play all"
          >
            <Play className="h-5 w-5 translate-x-[1px] fill-current" />
          </Button>
        </div>
      )}

      {vocalist.albums.length > 0 && (
        <section>
          <SectionHeader title="Appears on" />
          <CardGrid>
            {vocalist.albums.map((album) => (
              <AlbumCard
                key={album.id}
                album={album}
                onOpen={(a) => go({ name: "album", id: a.id })}
              />
            ))}
          </CardGrid>
        </section>
      )}

      {vocalist.songs.length > 0 ? (
        <section>
          <SectionHeader title="Songs" />
          <div className="rounded-lg bg-white/[0.02] p-2">
            {vocalist.songs.map((song, i) => (
              <SongRow
                key={song.id}
                song={song}
                index={i + 1}
                queue={vocalist.songs}
                onAddToPlaylist={(s) => useAddToPlaylist.getState().open(s)}
                canEdit={false}
                canDelete={false}
              />
            ))}
          </div>
        </section>
      ) : (
        <EmptyState
          icon={<Mic2 className="h-8 w-8" />}
          title="No songs for this vocalist yet"
        />
      )}
    </div>
  );
}
