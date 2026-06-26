"use client";

// Hope's Musicbox — Hidden <audio> element bound to the Zustand player store.
//
// This component renders the single global <audio> element and wires its events
// back into the store. Because it lives at the top of the page tree (above the
// view router), navigating between Home/Library/Search/Playlist/Album never
// unmounts it — so playback is uninterrupted.

import { useEffect, useRef } from "react";
import { registerAudio, usePlayerStore } from "@/store/playerStore";

export function AudioPlayer() {
  const ref = useRef<HTMLAudioElement | null>(null);

  // Register the element with the store once on mount.
  useEffect(() => {
    if (ref.current) {
      registerAudio(ref.current);
      // apply initial volume
      ref.current.volume = usePlayerStore.getState().volume;
    }
    return () => {
      registerAudio(null as unknown as HTMLAudioElement);
    };
  }, []);

  const onTimeUpdate = usePlayerStore((s) => s._onTimeUpdate);
  const onPlay = usePlayerStore((s) => s._onPlay);
  const onPause = usePlayerStore((s) => s._onPause);
  const onEnded = usePlayerStore((s) => s._onEnded);
  const onLoaded = usePlayerStore((s) => s._onLoaded);

  return (
    <audio
      ref={ref}
      preload="metadata"
      onTimeUpdate={(e) => {
        const el = e.currentTarget;
        let buffered = 0;
        try {
          if (el.buffered.length > 0)
            buffered = el.buffered.end(el.buffered.length - 1);
        } catch {
          /* ignore */
        }
        onTimeUpdate(el.currentTime, el.duration, buffered);
      }}
      onPlay={() => onPlay()}
      onPause={() => onPause()}
      onEnded={() => onEnded()}
      onLoadedMetadata={(e) => onLoaded(e.currentTarget.duration)}
      onDurationChange={(e) => onLoaded(e.currentTarget.duration)}
    />
  );
}
