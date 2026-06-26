"use client";

// Hope's Musicbox — Fixed bottom playback bar.
// Now-playing info (left) · transport controls + progress (center) · volume (right).

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import { usePlayerStore, formatTime } from "@/store/playerStore";
import { useUIStore } from "@/store/uiStore";
import { songArtwork } from "@/lib/api/artwork";
import { ArtworkImage } from "./ArtworkImage";
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Shuffle,
  Repeat,
  Repeat1,
  Volume2,
  Volume1,
  VolumeX,
  Heart,
  ListMusic,
} from "lucide-react";

export function BottomBar() {
  const currentSong = usePlayerStore((s) => s.currentSong);
  const isPlaying = usePlayerStore((s) => s.isPlaying);
  const progress = usePlayerStore((s) => s.progress);
  const duration = usePlayerStore((s) => s.duration);
  const volume = usePlayerStore((s) => s.volume);
  const muted = usePlayerStore((s) => s.muted);
  const repeat = usePlayerStore((s) => s.repeat);
  const shuffle = usePlayerStore((s) => s.shuffle);
  const queue = usePlayerStore((s) => s.queue);

  const togglePlay = usePlayerStore((s) => s.togglePlay);
  const next = usePlayerStore((s) => s.next);
  const prev = usePlayerStore((s) => s.prev);
  const seek = usePlayerStore((s) => s.seek);
  const setVolume = usePlayerStore((s) => s.setVolume);
  const toggleMute = usePlayerStore((s) => s.toggleMute);
  const cycleRepeat = usePlayerStore((s) => s.cycleRepeat);
  const toggleShuffle = usePlayerStore((s) => s.toggleShuffle);

  const go = useUIStore((s) => s.go);

  // Local "scrubbing" state so the slider tracks the pointer while dragging.
  const [scrubbing, setScrubbing] = useState<number | null>(null);
  const displayedProgress = scrubbing ?? progress;
  const pct =
    duration > 0 ? Math.min(100, (displayedProgress / duration) * 100) : 0;

  // Media-session integration (lock screen / hardware keys).
  useEffect(() => {
    if (!("mediaSession" in navigator) || !currentSong) return;
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: currentSong.title,
        artist: currentSong.artist?.name ?? "Unknown Artist",
        album: currentSong.album?.title ?? "",
        artwork: songArtwork(currentSong)
          ? [
              {
                src: songArtwork(currentSong)!,
                sizes: "512x512",
                type: "image/jpeg",
              },
            ]
          : [],
      });
      navigator.mediaSession.setActionHandler("play", () => togglePlay());
      navigator.mediaSession.setActionHandler("pause", () => togglePlay());
      navigator.mediaSession.setActionHandler("previoustrack", () => prev());
      navigator.mediaSession.setActionHandler("nexttrack", () => next());
    } catch {
      /* ignore */
    }
  }, [currentSong, togglePlay, prev, next]);

  const volIcon =
    muted || volume === 0 ? VolumeX : volume < 0.5 ? Volume1 : Volume2;
  const VolIcon = volIcon;

  return (
    <footer className="border-t border-sidebar-border bg-sidebar/95 px-4 py-3 backdrop-blur">
      <div className="grid grid-cols-[1fr_2fr_1fr] items-center gap-4">
        {/* Left: now playing */}
        <div className="flex min-w-0 items-center gap-3">
          {currentSong ? (
            <>
              <ArtworkImage
                src={songArtwork(currentSong)}
                alt={currentSong.title}
                seed={currentSong.id}
                className="h-14 w-14 shrink-0"
              />
              <div className="min-w-0">
                <div className="clamp-1 text-sm font-semibold">
                  {currentSong.title}
                </div>
                <div className="clamp-1 text-xs text-muted-foreground">
                  {currentSong.artist?.name ?? "Unknown Artist"}
                </div>
              </div>
              {currentSong.album && (
                <button
                  onClick={() =>
                    go({ name: "album", id: currentSong.album!.id })
                  }
                  className="hidden rounded-full p-1.5 text-muted-foreground hover:bg-white/10 hover:text-foreground sm:block"
                  aria-label="Go to album"
                >
                  <Heart className="h-4 w-4" />
                </button>
              )}
            </>
          ) : (
            <div className="flex items-center gap-3 text-muted-foreground">
              <div className="flex h-14 w-14 items-center justify-center rounded-md bg-white/5">
                <ListMusic className="h-5 w-5" />
              </div>
              <div className="text-sm">Nothing playing</div>
            </div>
          )}
        </div>

        {/* Center: transport + progress */}
        <div className="flex flex-col items-center gap-1.5">
          <div className="flex items-center gap-2 sm:gap-4">
            <button
              onClick={toggleShuffle}
              aria-label="Shuffle"
              className={cn(
                "relative flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground transition-colors hover:text-foreground",
                shuffle && "text-primary",
              )}
            >
              <Shuffle className="h-4 w-4" />
              {shuffle && (
                <span className="absolute -bottom-1 h-1 w-1 rounded-full bg-primary" />
              )}
            </button>
            <button
              onClick={prev}
              disabled={!currentSong}
              aria-label="Previous"
              className="flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground transition-colors hover:text-foreground disabled:opacity-40"
            >
              <SkipBack className="h-4 w-4 fill-current" />
            </button>
            <button
              onClick={togglePlay}
              disabled={!currentSong}
              aria-label={isPlaying ? "Pause" : "Play"}
              className="flex h-9 w-9 items-center justify-center rounded-full bg-foreground text-background transition-transform hover:scale-105 disabled:opacity-40"
            >
              {isPlaying ? (
                <Pause className="h-4 w-4 fill-current" />
              ) : (
                <Play className="h-4 w-4 translate-x-[1px] fill-current" />
              )}
            </button>
            <button
              onClick={() => next()}
              disabled={!currentSong}
              aria-label="Next"
              className="flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground transition-colors hover:text-foreground disabled:opacity-40"
            >
              <SkipForward className="h-4 w-4 fill-current" />
            </button>
            <button
              onClick={cycleRepeat}
              aria-label="Repeat"
              className={cn(
                "relative flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground transition-colors hover:text-foreground",
                repeat !== "off" && "text-primary",
              )}
            >
              {repeat === "one" ? (
                <Repeat1 className="h-4 w-4" />
              ) : (
                <Repeat className="h-4 w-4" />
              )}
              {repeat !== "off" && (
                <span className="absolute -bottom-1 h-1 w-1 rounded-full bg-primary" />
              )}
            </button>
          </div>

          {/* Progress bar */}
          <div className="flex w-full items-center gap-2">
            <span className="w-10 text-right text-[11px] tabular-nums text-muted-foreground">
              {formatTime(displayedProgress)}
            </span>
            <input
              type="range"
              className="mbx-slider group relative flex-1"
              min={0}
              max={duration || 0}
              step={0.1}
              value={displayedProgress}
              disabled={!currentSong}
              onChange={(e) => setScrubbing(parseFloat(e.target.value))}
              onPointerDown={() => setScrubbing(displayedProgress)}
              onPointerUp={(e) => {
                const v = scrubbing ?? 0;
                seek(v);
                setScrubbing(null);
                void e;
              }}
              style={{
                background: `linear-gradient(to right, oklch(0.62 0.22 300) ${pct}%, oklch(1 0 0 / 18%) ${pct}%)`,
              }}
              aria-label="Seek"
            />
            <span className="w-10 text-[11px] tabular-nums text-muted-foreground">
              {formatTime(duration)}
            </span>
          </div>
        </div>

        {/* Right: volume + queue count */}
        <div className="flex items-center justify-end gap-2">
          <span className="hidden text-[11px] text-muted-foreground sm:inline">
            {queue.length > 0 && `${queue.length} in queue`}
          </span>
          <button
            onClick={toggleMute}
            aria-label={muted ? "Unmute" : "Mute"}
            className="flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground hover:text-foreground"
          >
            <VolIcon className="h-4 w-4" />
          </button>
          <input
            type="range"
            className="mbx-slider hidden w-24 sm:block"
            min={0}
            max={1}
            step={0.01}
            value={muted ? 0 : volume}
            onChange={(e) => setVolume(parseFloat(e.target.value))}
            style={{
              background: `linear-gradient(to right, oklch(1 0 0 / 60%) ${(muted ? 0 : volume) * 100}%, oklch(1 0 0 / 18%) ${(muted ? 0 : volume) * 100}%)`,
            }}
            aria-label="Volume"
          />
        </div>
      </div>
    </footer>
  );
}
