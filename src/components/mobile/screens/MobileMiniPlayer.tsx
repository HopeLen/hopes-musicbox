"use client";

// Hope's Musicbox (mobile preview) — Mini player above the tab bar.

import { usePlayerStore, formatTime } from "@/store/playerStore";
import { songArtwork } from "@/lib/api/artwork";
import { ArtworkImage } from "@/components/musicbox/ArtworkImage";
import { Play, Pause, SkipForward } from "lucide-react";

interface Props {
  onOpen: () => void;
}

export function MobileMiniPlayer({ onOpen }: Props) {
  const currentSong = usePlayerStore((s) => s.currentSong);
  const isPlaying = usePlayerStore((s) => s.isPlaying);
  const togglePlay = usePlayerStore((s) => s.togglePlay);
  const next = usePlayerStore((s) => s.next);
  const progress = usePlayerStore((s) => s.progress);
  const duration = usePlayerStore((s) => s.duration);

  if (!currentSong) return null;

  const pct = duration > 0 ? Math.min(100, (progress / duration) * 100) : 0;

  return (
    <div className="absolute bottom-14 left-0 right-0 z-10 border-t border-white/10 bg-[#1f1a2a]">
      {/* progress line */}
      <div className="h-0.5 w-full bg-white/10">
        <div className="h-full bg-primary" style={{ width: `${pct}%` }} />
      </div>
      <div className="flex items-center gap-2 px-2 py-2">
        <button
          onClick={onOpen}
          className="flex min-w-0 flex-1 items-center gap-2 text-left"
        >
          <ArtworkImage
            src={songArtwork(currentSong)}
            alt={currentSong.title}
            seed={currentSong.id}
            className="h-11 w-11 shrink-0"
            rounded="rounded-md"
          />
          <div className="min-w-0">
            <div className="clamp-1 text-[13px] font-semibold text-foreground">
              {currentSong.title}
            </div>
            <div className="clamp-1 text-[11px] text-muted-foreground">
              {currentSong.artist?.name ?? "Unknown Artist"}
            </div>
          </div>
        </button>
        <div className="flex items-center gap-1">
          <button
            onClick={togglePlay}
            aria-label={isPlaying ? "Pause" : "Play"}
            className="flex h-9 w-9 items-center justify-center rounded-full text-foreground"
          >
            {isPlaying ? (
              <Pause className="h-6 w-6 fill-current" />
            ) : (
              <Play className="h-6 w-6 translate-x-[1px] fill-current" />
            )}
          </button>
          <button
            onClick={() => next()}
            aria-label="Next"
            className="flex h-9 w-9 items-center justify-center rounded-full text-foreground"
          >
            <SkipForward className="h-5 w-5 fill-current" />
          </button>
        </div>
      </div>
    </div>
  );
}
