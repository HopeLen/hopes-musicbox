"use client";

// Hope's Musicbox (mobile preview) — Full-screen Now Playing overlay.

import { useState } from "react";
import { usePlayerStore, formatTime } from "@/store/playerStore";
import { songArtwork } from "@/lib/api/artwork";
import { ArtworkImage } from "@/components/musicbox/ArtworkImage";
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Shuffle,
  Repeat,
  Repeat1,
  ChevronDown,
  Volume2,
  Volume1,
  VolumeX,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface Props {
  onClose: () => void;
}

export function MobileNowPlayingScreen({ onClose }: Props) {
  const currentSong = usePlayerStore((s) => s.currentSong);
  const isPlaying = usePlayerStore((s) => s.isPlaying);
  const progress = usePlayerStore((s) => s.progress);
  const duration = usePlayerStore((s) => s.duration);
  const volume = usePlayerStore((s) => s.volume);
  const repeat = usePlayerStore((s) => s.repeat);
  const shuffle = usePlayerStore((s) => s.shuffle);
  const togglePlay = usePlayerStore((s) => s.togglePlay);
  const next = usePlayerStore((s) => s.next);
  const prev = usePlayerStore((s) => s.prev);
  const seek = usePlayerStore((s) => s.seek);
  const setVolume = usePlayerStore((s) => s.setVolume);
  const cycleRepeat = usePlayerStore((s) => s.cycleRepeat);
  const toggleShuffle = usePlayerStore((s) => s.toggleShuffle);

  const [scrubbing, setScrubbing] = useState<number | null>(null);
  const displayedProgress = scrubbing ?? progress;
  const pct =
    duration > 0 ? Math.min(100, (displayedProgress / duration) * 100) : 0;

  if (!currentSong) {
    return (
      <div className="absolute inset-0 z-40 flex flex-col items-center justify-center bg-[#0d0b12]">
        <button
          onClick={onClose}
          className="absolute left-4 top-12 text-muted-foreground"
        >
          <ChevronDown className="h-7 w-7" />
        </button>
        <span className="text-sm text-muted-foreground">Nothing playing</span>
      </div>
    );
  }

  const VolIcon = volume === 0 ? VolumeX : volume < 0.5 ? Volume1 : Volume2;

  return (
    <div className="absolute inset-0 z-40 flex flex-col bg-[#0d0b12] px-6 pb-10 pt-12">
      <button
        onClick={onClose}
        className="absolute left-4 top-12 z-10 text-muted-foreground"
      >
        <ChevronDown className="h-7 w-7" />
      </button>

      {/* Artwork */}
      <div className="flex flex-1 items-center justify-center">
        <ArtworkImage
          src={songArtwork(currentSong)}
          alt={currentSong.title}
          seed={currentSong.id}
          className="aspect-square w-full max-w-[300px] shadow-2xl"
          rounded="rounded-2xl"
        />
      </div>

      {/* Title */}
      <div className="mb-4 text-center">
        <h2 className="clamp-2 text-xl font-bold">{currentSong.title}</h2>
        <p className="clamp-1 mt-1 text-sm text-muted-foreground">
          {currentSong.artist?.name ?? "Unknown"}
          {currentSong.vocalists && currentSong.vocalists.length > 0
            ? ` · vox: ${currentSong.vocalists.map((v) => v.name).join(", ")}`
            : ""}
        </p>
      </div>

      {/* Progress */}
      <div className="mb-4">
        <input
          type="range"
          className="mbx-slider w-full"
          min={0}
          max={duration || 0}
          step={0.1}
          value={displayedProgress}
          onChange={(e) => setScrubbing(parseFloat(e.target.value))}
          onPointerUp={() => {
            if (scrubbing !== null) seek(scrubbing);
            setScrubbing(null);
          }}
          style={{
            background: `linear-gradient(to right, oklch(0.62 0.22 300) ${pct}%, oklch(1 0 0 / 18%) ${pct}%)`,
          }}
          aria-label="Seek"
        />
        <div className="flex justify-between text-[11px] tabular-nums text-muted-foreground">
          <span>{formatTime(displayedProgress)}</span>
          <span>{formatTime(duration)}</span>
        </div>
      </div>

      {/* Transport */}
      <div className="mb-6 flex items-center justify-between px-2">
        <button
          onClick={toggleShuffle}
          className={cn(
            "relative flex h-10 w-10 items-center justify-center",
            shuffle ? "text-primary" : "text-muted-foreground",
          )}
        >
          <Shuffle className="h-5 w-5" />
          {shuffle && (
            <span className="absolute -bottom-0.5 h-1 w-1 rounded-full bg-primary" />
          )}
        </button>
        <button
          onClick={prev}
          className="flex h-12 w-12 items-center justify-center text-foreground"
        >
          <SkipBack className="h-8 w-8 fill-current" />
        </button>
        <button
          onClick={togglePlay}
          className="flex h-16 w-16 items-center justify-center rounded-full bg-white text-black active:scale-95"
        >
          {isPlaying ? (
            <Pause className="h-8 w-8 fill-current" />
          ) : (
            <Play className="h-8 w-8 translate-x-[1px] fill-current" />
          )}
        </button>
        <button
          onClick={() => next()}
          className="flex h-12 w-12 items-center justify-center text-foreground"
        >
          <SkipForward className="h-8 w-8 fill-current" />
        </button>
        <button
          onClick={cycleRepeat}
          className={cn(
            "relative flex h-10 w-10 items-center justify-center",
            repeat !== "off" ? "text-primary" : "text-muted-foreground",
          )}
        >
          {repeat === "one" ? (
            <Repeat1 className="h-5 w-5" />
          ) : (
            <Repeat className="h-5 w-5" />
          )}
          {repeat !== "off" && (
            <span className="absolute -bottom-0.5 h-1 w-1 rounded-full bg-primary" />
          )}
        </button>
      </div>

      {/* Volume */}
      <div className="flex items-center gap-3">
        <VolIcon className="h-4 w-4 text-muted-foreground" />
        <input
          type="range"
          className="mbx-slider flex-1"
          min={0}
          max={1}
          step={0.01}
          value={volume}
          onChange={(e) => setVolume(parseFloat(e.target.value))}
          style={{
            background: `linear-gradient(to right, oklch(1 0 0 / 60%) ${volume * 100}%, oklch(1 0 0 / 18%) ${volume * 100}%)`,
          }}
          aria-label="Volume"
        />
      </div>
    </div>
  );
}
