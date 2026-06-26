"use client";

// Hope's Musicbox — Album card (grid tile). Clicking navigates to the album view.

import { cn } from "@/lib/utils";
import type { AlbumDTO } from "@/lib/types";
import { albumArtwork } from "@/lib/api/artwork";
import { ArtworkImage } from "./ArtworkImage";
import { Play } from "lucide-react";

interface Props {
  album: AlbumDTO;
  onOpen: (album: AlbumDTO) => void;
  onPlay?: (album: AlbumDTO) => void;
}

export function AlbumCard({ album, onOpen, onPlay }: Props) {
  return (
    <div
      className="group cursor-pointer rounded-lg bg-white/[0.03] p-4 transition-colors hover:bg-white/[0.08]"
      onClick={() => onOpen(album)}
    >
      <div className="relative mb-3 aspect-square w-full">
        <ArtworkImage
          src={albumArtwork(album)}
          alt={album.title}
          seed={album.id}
          className="h-full w-full shadow-lg"
          rounded="rounded-md"
        />
        {onPlay && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onPlay(album);
            }}
            aria-label={`Play ${album.title}`}
            className="absolute bottom-2 right-2 flex h-11 w-11 translate-y-2 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-xl opacity-0 transition-all hover:scale-105 group-hover:translate-y-0 group-hover:opacity-100"
          >
            <Play className="h-5 w-5 translate-x-[1px] fill-current" />
          </button>
        )}
      </div>
      <div className="clamp-1 text-sm font-semibold text-foreground">
        {album.title}
      </div>
      <div className="clamp-1 mt-1 text-xs text-muted-foreground">
        {album.artist?.name ?? "Unknown Artist"}
        {album.releaseYear ? ` · ${album.releaseYear}` : ""}
      </div>
    </div>
  );
}
