// Hope's Musicbox (mobile) — Player store (Zustand) bound to react-native-track-player.
//
// TrackPlayer handles the native audio queue, HTTP Range-seeking, background
// playback, lock-screen controls, and the OS media-session integration. This
// store mirrors its state into Zustand so React components can subscribe
// declaratively.
//
// On the web preview, TrackPlayer's web extension delegates to an <audio>
// element — so the same store works across native + web.

import TrackPlayer, {
  Event,
  State,
  Track,
  RepeatMode,
} from "react-native-track-player";
import { create } from "zustand";
import type { SongDTO } from "../types";
import { streamUrl, artworkUrl } from "../api/client";

type RepeatMode2 = "off" | "all" | "one";

interface PlayerStore {
  currentSong: SongDTO | null;
  queue: SongDTO[];
  queueIndex: number;
  isPlaying: boolean;
  isReady: boolean;
  progress: number;
  duration: number;
  buffered: number;
  volume: number;
  repeat: RepeatMode2;
  shuffle: boolean;

  // lifecycle
  init: () => Promise<void>;
  destroy: () => Promise<void>;

  // actions
  playSong: (song: SongDTO, queue?: SongDTO[]) => Promise<void>;
  playQueue: (queue: SongDTO[], startIndex?: number) => Promise<void>;
  togglePlay: () => Promise<void>;
  pause: () => Promise<void>;
  resume: () => Promise<void>;
  next: () => Promise<void>;
  prev: () => Promise<void>;
  seek: (seconds: number) => Promise<void>;
  seekBy: (delta: number) => Promise<void>;
  setVolume: (v: number) => Promise<void>;
  cycleRepeat: () => Promise<void>;
  toggleShuffle: () => Promise<void>;
  addToQueue: (song: SongDTO) => Promise<void>;

  // internal — called by the playback service event handler
  _onState: (state: State | undefined) => void;
  _onProgress: (pos: number, dur: number, buf: number) => void;
  _onTrackChanged: (index: number) => void;
  _onEnded: () => void;
}

function toTrack(song: SongDTO): Track {
  return {
    id: song.id,
    url: streamUrl(song.id),
    title: song.title,
    artist: song.artist?.name ?? "Unknown Artist",
    artwork: artworkUrl(song.album?.imageUrl) ?? undefined,
    isLiveStream: false,
    // custom payload so we can recover the SongDTO on track changes
    // (TrackType stores extras via `headers`/`description` hacks; we keep a map)
  } as Track;
}

// Side-table: songId -> SongDTO, so we can hydrate currentSong on track changes
// without re-fetching from the API.
const songMap = new Map<string, SongDTO>();
function indexSong(s: SongDTO) {
  songMap.set(s.id, s);
}

export const usePlayerStore = create<PlayerStore>((set, get) => ({
  currentSong: null,
  queue: [],
  queueIndex: -1,
  isPlaying: false,
  isReady: false,
  progress: 0,
  duration: 0,
  buffered: 0,
  volume: 1,
  repeat: "off",
  shuffle: false,

  init: async () => {
    await TrackPlayer.setupPlayer();
    await TrackPlayer.updateOptions({
      android: {
        appKilledPlaybackBehavior: "ContinuePlayback",
      },
      capabilities: [
        "play",
        "pause",
        "skipToNext",
        "skipToPrevious",
        "seekTo",
        "setVolume",
      ],
      compactCapabilities: ["play", "pause", "skipToNext"],
    });
    set({ isReady: true });
  },

  destroy: async () => {
    try {
      await TrackPlayer.destroy();
    } catch {
      /* ignore */
    }
    set({
      isReady: false,
      isPlaying: false,
      currentSong: null,
      queue: [],
      queueIndex: -1,
    });
  },

  playSong: async (song, queue) => {
    const q = queue && queue.length > 0 ? queue : [song];
    const idx = Math.max(
      0,
      q.findIndex((s) => s.id === song.id),
    );
    q.forEach(indexSong);
    await TrackPlayer.reset();
    await TrackPlayer.add(q.map(toTrack));
    await TrackPlayer.skip(idx);
    await TrackPlayer.play();
    set({
      currentSong: song,
      queue: q,
      queueIndex: idx,
      isPlaying: true,
      progress: 0,
      duration: song.duration || 0,
    });
  },

  playQueue: async (queue, startIndex = 0) => {
    if (queue.length === 0) return;
    const idx = Math.min(Math.max(0, startIndex), queue.length - 1);
    queue.forEach(indexSong);
    await TrackPlayer.reset();
    await TrackPlayer.add(queue.map(toTrack));
    await TrackPlayer.skip(idx);
    await TrackPlayer.play();
    set({
      currentSong: queue[idx],
      queue,
      queueIndex: idx,
      isPlaying: true,
      progress: 0,
      duration: queue[idx].duration || 0,
    });
  },

  togglePlay: async () => {
    const { isPlaying } = get();
    if (isPlaying) {
      await TrackPlayer.pause();
      set({ isPlaying: false });
    } else {
      await TrackPlayer.play();
      set({ isPlaying: true });
    }
  },

  pause: async () => {
    await TrackPlayer.pause();
    set({ isPlaying: false });
  },

  resume: async () => {
    await TrackPlayer.play();
    set({ isPlaying: true });
  },

  next: async () => {
    const { queue, queueIndex, repeat } = get();
    if (queue.length === 0) return;
    if (repeat === "one") {
      await TrackPlayer.seekTo(0);
      await TrackPlayer.play();
      set({ isPlaying: true, progress: 0 });
      return;
    }
    let nextIdx = queueIndex + 1;
    if (nextIdx >= queue.length) {
      if (repeat === "all") nextIdx = 0;
      else {
        await TrackPlayer.pause();
        set({ isPlaying: false });
        return;
      }
    }
    await TrackPlayer.skip(nextIdx);
    await TrackPlayer.play();
    set({
      currentSong: queue[nextIdx],
      queueIndex: nextIdx,
      isPlaying: true,
      progress: 0,
      duration: queue[nextIdx].duration || 0,
    });
  },

  prev: async () => {
    const { queue, queueIndex, progress } = get();
    if (queue.length === 0) return;
    if (progress > 3) {
      await TrackPlayer.seekTo(0);
      set({ progress: 0 });
      return;
    }
    let prevIdx = Math.max(0, queueIndex - 1);
    await TrackPlayer.skip(prevIdx);
    await TrackPlayer.play();
    set({
      currentSong: queue[prevIdx],
      queueIndex: prevIdx,
      isPlaying: true,
      progress: 0,
      duration: queue[prevIdx].duration || 0,
    });
  },

  seek: async (seconds) => {
    await TrackPlayer.seekTo(seconds);
    set({ progress: seconds });
  },

  seekBy: async (delta) => {
    const { progress, duration } = get();
    const next = Math.max(
      0,
      Math.min(duration || progress + delta, progress + delta),
    );
    await TrackPlayer.seekTo(next);
    set({ progress: next });
  },

  setVolume: async (v) => {
    const clamped = Math.max(0, Math.min(1, v));
    await TrackPlayer.setVolume(clamped);
    set({ volume: clamped });
  },

  cycleRepeat: async () => {
    const order: RepeatMode2[] = ["off", "all", "one"];
    const cur = get().repeat;
    const nextMode = order[(order.indexOf(cur) + 1) % order.length];
    await TrackPlayer.setRepeatMode(
      nextMode === "all"
        ? RepeatMode.Queue
        : nextMode === "one"
          ? RepeatMode.Track
          : RepeatMode.Off,
    );
    set({ repeat: nextMode });
  },

  toggleShuffle: async () => {
    // TrackPlayer doesn't natively shuffle a loaded queue; we re-add in
    // shuffled order keeping the current track first.
    const { queue, queueIndex, currentSong, shuffle } = get();
    const next = !shuffle;
    if (next && queue.length > 1 && currentSong) {
      const rest = queue.filter((_, i) => i !== queueIndex);
      for (let i = rest.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [rest[i], rest[j]] = [rest[j], rest[i]];
      }
      const shuffled = [currentSong, ...rest];
      const tracks = shuffled.map(toTrack);
      await TrackPlayer.reset();
      await TrackPlayer.add(tracks);
      await TrackPlayer.skip(0);
      set({ queue: shuffled, queueIndex: 0, shuffle: true });
      // Preserve playback state.
      if (get().isPlaying) await TrackPlayer.play();
    } else {
      set({ shuffle: next });
    }
  },

  addToQueue: async (song) => {
    const { queue, currentSong } = get();
    if (!currentSong) {
      await get().playSong(song);
      return;
    }
    indexSong(song);
    await TrackPlayer.add(toTrack(song));
    set({ queue: [...queue, song] });
  },

  // ---- internal callbacks ----
  _onState: (state) => {
    if (state === State.Playing) set({ isPlaying: true });
    else if (state === State.Paused || state === State.Stopped)
      set({ isPlaying: false });
  },
  _onProgress: (pos, dur, buf) => {
    set({ progress: pos, duration: dur || 0, buffered: buf });
  },
  _onTrackChanged: (index) => {
    const { queue } = get();
    const song = queue[index];
    if (song)
      set({
        currentSong: song,
        queueIndex: index,
        progress: 0,
        duration: song.duration || 0,
      });
  },
  _onEnded: async () => {
    await get().next();
  },
}));

/** Format seconds as m:ss or h:mm:ss. */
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
