"use client";

// Hope's Musicbox — A single song row (used in album/playlist/search/library lists).

import { cn } from "@/lib/utils";
import type { SongDTO } from "@/lib/types";
import { usePlayerStore, formatTime } from "@/store/playerStore";
import { useSongEdit } from "@/store/songEditStore";
import { songArtwork } from "@/lib/api/artwork";
import { ArtworkImage } from "./ArtworkImage";
import {
  Play,
  Pause,
  MoreHorizontal,
  ListPlus,
  Trash2,
  Pencil,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

interface Props {
  song: SongDTO;
  queue?: SongDTO[];
  index?: number;
  showArtwork?: boolean;
  onAddToPlaylist?: (song: SongDTO) => void;
  onDelete?: (song: SongDTO) => void;
  canDelete?: boolean;
  canEdit?: boolean;
}

export function SongRow({
  song,
  queue,
  index,
  showArtwork = true,
  onAddToPlaylist,
  onDelete,
  canDelete,
  canEdit,
}: Props) {
  const currentSong = usePlayerStore((s) => s.currentSong);
  const isPlaying = usePlayerStore((s) => s.isPlaying);
  const playSong = usePlayerStore((s) => s.playSong);
  const togglePlay = usePlayerStore((s) => s.togglePlay);
  const addToQueue = usePlayerStore((s) => s.addToQueue);
  const openEdit = useSongEdit((s) => s.open);

  const isCurrent = currentSong?.id === song.id;
  const playingNow = isCurrent && isPlaying;

  const handlePlay = () => {
    if (isCurrent) togglePlay();
    else playSong(song, queue);
  };

  return (
    <div
      className={cn(
        "group grid grid-cols-[auto_1fr_auto] items-center gap-3 rounded-md px-2 py-2 transition-colors",
        "hover:bg-white/5",
        isCurrent && "bg-white/5",
      )}
    >
      <div className="flex items-center gap-3">
        <div className="relative h-10 w-10 shrink-0">
          {showArtwork && (
            <ArtworkImage
              src={songArtwork(song)}
              alt={song.title}
              seed={song.id}
              className="h-10 w-10"
            />
          )}
          <button
            onClick={handlePlay}
            aria-label={playingNow ? "Pause" : "Play"}
            className={cn(
              "absolute inset-0 flex items-center justify-center rounded-md bg-black/50 opacity-0 transition-opacity group-hover:opacity-100",
              (isCurrent || !showArtwork) && "group-hover:opacity-100",
              !showArtwork && "opacity-0",
            )}
          >
            {playingNow ? (
              <Pause className="h-4 w-4 fill-white text-white" />
            ) : (
              <Play className="h-4 w-4 fill-white text-white" />
            )}
          </button>
          {!showArtwork && (
            <button
              onClick={handlePlay}
              aria-label={playingNow ? "Pause" : "Play"}
              className="flex h-10 w-10 items-center justify-center rounded-md text-muted-foreground transition-colors hover:text-foreground"
            >
              {playingNow ? (
                <Pause className="h-4 w-4 fill-current" />
              ) : (
                <Play className="h-4 w-4 fill-current" />
              )}
            </button>
          )}
        </div>
        {typeof index === "number" && !showArtwork && (
          <span className="w-5 text-right text-sm tabular-nums text-muted-foreground">
            {isCurrent ? (
              <span
                className="inline-flex items-end gap-[2px]"
                aria-label="now playing"
              >
                <span className="eq-bar" />
                <span className="eq-bar" />
                <span className="eq-bar" />
              </span>
            ) : (
              index
            )}
          </span>
        )}
      </div>

      <div className="min-w-0">
        <div
          className={cn(
            "clamp-1 text-sm font-medium",
            isCurrent ? "text-primary" : "text-foreground",
          )}
        >
          {song.title}
        </div>
        <div className="clamp-1 text-xs text-muted-foreground">
          {song.artist?.name ?? "Unknown Artist"}
          {song.album ? ` · ${song.album.title}` : ""}
          {song.vocalists && song.vocalists.length > 0
            ? ` · vox: ${song.vocalists.map((v) => v.name).join(", ")}`
            : ""}
        </div>
      </div>

      <div className="flex items-center gap-1">
        {onAddToPlaylist && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                className="flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground opacity-0 transition-opacity hover:text-foreground group-hover:opacity-100"
                aria-label="More options"
              >
                <MoreHorizontal className="h-4 w-4" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48">
              <DropdownMenuItem onClick={() => addToQueue(song)}>
                <ListPlus className="mr-2 h-4 w-4" /> Add to queue
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => onAddToPlaylist(song)}>
                <ListPlus className="mr-2 h-4 w-4" /> Add to playlist
              </DropdownMenuItem>
              {canEdit && (
                <DropdownMenuItem onClick={() => openEdit(song)}>
                  <Pencil className="mr-2 h-4 w-4" /> Edit song
                </DropdownMenuItem>
              )}
              {canDelete && onDelete && (
                <DropdownMenuItem
                  className="text-destructive focus:text-destructive"
                  onClick={() => onDelete(song)}
                >
                  <Trash2 className="mr-2 h-4 w-4" /> Delete song
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
        <span className="w-12 text-right text-xs tabular-nums text-muted-foreground">
          {formatTime(song.duration)}
        </span>
      </div>
    </div>
  );
}
