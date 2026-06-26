// Hope's Musicbox — Global player store (Zustand)
//
// The single <audio> element is bound to this store so that navigating the UI
// never interrupts playback. The audio element is held OUTSIDE React state (a
// module-level ref) to avoid re-renders; store actions operate on it directly.

import { create } from "zustand";
import type { SongDTO } from "@/lib/types";

type RepeatMode = "off" | "all" | "one";

interface PlayerStore {
  currentSong: SongDTO | null;
  queue: SongDTO[];
  queueIndex: number;
  isPlaying: boolean;
  progress: number; // seconds played
  duration: number; // seconds (NaN-safe via 0)
  volume: number; // 0..1
  muted: boolean;
  repeat: RepeatMode;
  shuffle: boolean;
  buffered: number; // seconds buffered

  // intent flags
  _seekTo: number | null; // when set, AudioPlayer applies & clears

  // actions
  playSong: (song: SongDTO, queue?: SongDTO[]) => void;
  playQueue: (queue: SongDTO[], startIndex?: number) => void;
  togglePlay: () => void;
  pause: () => void;
  resume: () => void;
  next: (auto?: boolean) => void;
  prev: () => void;
  seek: (seconds: number) => void;
  setVolume: (v: number) => void;
  toggleMute: () => void;
  cycleRepeat: () => void;
  toggleShuffle: () => void;
  addToQueue: (song: SongDTO) => void;
  removeFromQueue: (index: number) => void;
  clearQueue: () => void;

  // called by AudioPlayer to push native element state back into the store
  _onTimeUpdate: (current: number, duration: number, buffered: number) => void;
  _onPlay: () => void;
  _onPause: () => void;
  _onEnded: () => void;
  _onLoaded: (duration: number) => void;
  _consumeSeek: () => number | null;
}

// Module-level audio element reference — shared with AudioPlayer component.
let audioEl: HTMLAudioElement | null = null;
export function registerAudio(el: HTMLAudioElement) {
  audioEl = el;
}
export function getAudio(): HTMLAudioElement | null {
  return audioEl;
}

function shuffleArray<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function streamUrl(song: SongDTO): string {
  return `/api/songs/${song.id}/stream`;
}

export const usePlayerStore = create<PlayerStore>((set, get) => ({
  currentSong: null,
  queue: [],
  queueIndex: -1,
  isPlaying: false,
  progress: 0,
  duration: 0,
  volume: 0.85,
  muted: false,
  repeat: "off",
  shuffle: false,
  buffered: 0,
  _seekTo: null,

  playSong: (song, queue) => {
    const q = queue && queue.length > 0 ? queue : [song];
    const idx = Math.max(
      0,
      q.findIndex((s) => s.id === song.id),
    );
    set({
      currentSong: song,
      queue: q,
      queueIndex: idx,
      isPlaying: true,
      progress: 0,
      duration: song.duration || 0,
    });
    const el = getAudio();
    if (el) {
      el.src = streamUrl(song);
      el.currentTime = 0;
      el.volume = get().muted ? 0 : get().volume;
      el.play().catch(() => {
        // Autoplay can be blocked until user gesture; flip to paused.
        set({ isPlaying: false });
      });
    }
  },

  playQueue: (queue, startIndex = 0) => {
    if (queue.length === 0) return;
    const idx = Math.min(Math.max(0, startIndex), queue.length - 1);
    const song = queue[idx];
    get().playSong(song, queue);
  },

  togglePlay: () => {
    const el = getAudio();
    const st = get();
    if (!st.currentSong) return;
    if (st.isPlaying) {
      el?.pause();
      set({ isPlaying: false });
    } else {
      el?.play().catch(() => set({ isPlaying: false }));
      set({ isPlaying: true });
    }
  },

  pause: () => {
    getAudio()?.pause();
    set({ isPlaying: false });
  },

  resume: () => {
    const st = get();
    if (!st.currentSong) return;
    getAudio()
      ?.play()
      .catch(() => set({ isPlaying: false }));
    set({ isPlaying: true });
  },

  next: (auto = false) => {
    const { queue, queueIndex, repeat, shuffle } = get();
    if (queue.length === 0) return;

    if (repeat === "one" && auto) {
      // repeat the same track
      const song = queue[queueIndex];
      const el = getAudio();
      if (el && song) {
        el.currentTime = 0;
        el.play().catch(() => set({ isPlaying: false }));
        set({ isPlaying: true, progress: 0 });
      }
      return;
    }

    let nextIdx: number;
    if (shuffle) {
      if (queue.length === 1) nextIdx = queueIndex;
      else {
        do {
          nextIdx = Math.floor(Math.random() * queue.length);
        } while (nextIdx === queueIndex);
      }
    } else {
      nextIdx = queueIndex + 1;
      if (nextIdx >= queue.length) {
        if (repeat === "all") nextIdx = 0;
        else {
          // end of queue
          set({ isPlaying: false, progress: 0 });
          const el = getAudio();
          if (el) el.pause();
          return;
        }
      }
    }
    const song = queue[nextIdx];
    if (!song) return;
    set({
      currentSong: song,
      queueIndex: nextIdx,
      isPlaying: true,
      progress: 0,
      duration: song.duration || 0,
    });
    const el = getAudio();
    if (el) {
      el.src = streamUrl(song);
      el.currentTime = 0;
      el.volume = get().muted ? 0 : get().volume;
      el.play().catch(() => set({ isPlaying: false }));
    }
  },

  prev: () => {
    const { queue, queueIndex, progress } = get();
    if (queue.length === 0) return;
    // If we're >3s into the track, restart it instead of jumping back.
    if (progress > 3) {
      const el = getAudio();
      if (el) el.currentTime = 0;
      set({ progress: 0 });
      return;
    }
    let prevIdx = queueIndex - 1;
    if (prevIdx < 0) prevIdx = 0;
    const song = queue[prevIdx];
    if (!song) return;
    set({
      currentSong: song,
      queueIndex: prevIdx,
      isPlaying: true,
      progress: 0,
      duration: song.duration || 0,
    });
    const el = getAudio();
    if (el) {
      el.src = streamUrl(song);
      el.currentTime = 0;
      el.volume = get().muted ? 0 : get().volume;
      el.play().catch(() => set({ isPlaying: false }));
    }
  },

  seek: (seconds) => {
    const el = getAudio();
    if (el) el.currentTime = seconds;
    set({ progress: seconds });
  },

  setVolume: (v) => {
    const clamped = Math.min(1, Math.max(0, v));
    const el = getAudio();
    if (el) {
      el.volume = clamped;
      el.muted = clamped === 0;
    }
    set({ volume: clamped, muted: clamped === 0 });
  },

  toggleMute: () => {
    const { muted, volume } = get();
    const el = getAudio();
    const nextMuted = !muted;
    if (el) el.muted = nextMuted;
    set({ muted: nextMuted });
    if (!nextMuted && volume === 0) set({ volume: 0.5 });
  },

  cycleRepeat: () => {
    const order: RepeatMode[] = ["off", "all", "one"];
    const cur = get().repeat;
    const next = order[(order.indexOf(cur) + 1) % order.length];
    set({ repeat: next });
  },

  toggleShuffle: () => {
    const cur = get().shuffle;
    if (!cur) {
      // when enabling shuffle, reshuffle the upcoming queue (keep current song first)
      const { queue, queueIndex } = get();
      if (queue.length > 1) {
        const current = queue[queueIndex];
        const rest = queue.filter((_, i) => i !== queueIndex);
        const shuffled = [current, ...shuffleArray(rest)].filter(Boolean);
        set({ queue: shuffled, queueIndex: 0, shuffle: true });
        return;
      }
    }
    set({ shuffle: !cur });
  },

  addToQueue: (song) => {
    const { queue, currentSong } = get();
    if (!currentSong) {
      get().playSong(song);
      return;
    }
    set({ queue: [...queue, song] });
  },

  removeFromQueue: (index) => {
    const { queue, queueIndex } = get();
    if (index < 0 || index >= queue.length) return;
    const newQueue = queue.filter((_, i) => i !== index);
    let newIdx = queueIndex;
    if (index < queueIndex) newIdx = queueIndex - 1;
    else if (index === queueIndex)
      newIdx = Math.min(queueIndex, newQueue.length - 1);
    set({ queue: newQueue, queueIndex: newIdx });
  },

  clearQueue: () => {
    const { currentSong } = get();
    set({
      queue: currentSong ? [currentSong] : [],
      queueIndex: currentSong ? 0 : -1,
    });
  },

  // ---- internal callbacks from AudioPlayer ----
  _onTimeUpdate: (current, duration, buffered) => {
    set({ progress: current, duration: duration || 0, buffered });
  },
  _onPlay: () => set({ isPlaying: true }),
  _onPause: () => set({ isPlaying: false }),
  _onEnded: () => get().next(true),
  _onLoaded: (duration) => set({ duration: duration || 0 }),
  _consumeSeek: () => {
    const s = get()._seekTo;
    if (s !== null) set({ _seekTo: null });
    return s;
  },
}));

/** Helper to format seconds as m:ss or h:mm:ss */
export function formatTime(total: number): string {
  if (!Number.isFinite(total) || total < 0) return "0:00";
  const t = Math.floor(total);
  const h = Math.floor(t / 3600);
  const m = Math.floor((t % 3600) / 60);
  const s = t % 60;
  if (h > 0)
    return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  return `${m}:${String(s).padStart(2, "0")}`;
}
