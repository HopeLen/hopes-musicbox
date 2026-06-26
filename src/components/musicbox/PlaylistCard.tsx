"use client";

// Hope's Musicbox — Playlist card (grid tile).

import type { PlaylistDTO } from "@/lib/types";
import { playlistArtwork } from "@/lib/api/artwork";
import { ArtworkImage } from "./ArtworkImage";
import { Play, ListMusic } from "lucide-react";

interface Props {
  playlist: PlaylistDTO;
  onOpen: (playlist: PlaylistDTO) => void;
  onPlay?: (playlist: PlaylistDTO) => void;
}

export function PlaylistCard({ playlist, onOpen, onPlay }: Props) {
  return (
    <div
      className="group cursor-pointer rounded-lg bg-white/[0.03] p-4 transition-colors hover:bg-white/[0.08]"
      onClick={() => onOpen(playlist)}
    >
      <div className="relative mb-3 aspect-square w-full">
        <ArtworkImage
          src={playlistArtwork(playlist)}
          alt={playlist.name}
          seed={playlist.id}
          className="h-full w-full shadow-lg"
          rounded="rounded-md"
          iconClassName="h-1/3 w-1/3"
        />
        {onPlay && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onPlay(playlist);
            }}
            aria-label={`Play ${playlist.name}`}
            className="absolute bottom-2 right-2 flex h-11 w-11 translate-y-2 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-xl opacity-0 transition-all hover:scale-105 group-hover:translate-y-0 group-hover:opacity-100"
          >
            <Play className="h-5 w-5 translate-x-[1px] fill-current" />
          </button>
        )}
      </div>
      <div className="clamp-1 text-sm font-semibold text-foreground">
        {playlist.name}
      </div>
      <div className="clamp-1 mt-1 flex items-center gap-1 text-xs text-muted-foreground">
        <ListMusic className="h-3 w-3" />
        {playlist.songCount != null
          ? `${playlist.songCount} songs`
          : "Playlist"}
      </div>
    </div>
  );
}
