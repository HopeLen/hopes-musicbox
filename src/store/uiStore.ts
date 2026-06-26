// Hope's Musicbox — UI navigation store (single-page view router).
// Since the app exposes only the `/` route, view switching is handled in-memory.

import { create } from "zustand";

export type View =
  | { name: "home" }
  | { name: "search"; query: string }
  | {
      name: "library";
      tab: "albums" | "artists" | "vocalists" | "playlists" | "songs";
    }
  | { name: "album"; id: string }
  | { name: "playlist"; id: string }
  | { name: "artist"; id: string }
  | { name: "vocalist"; id: string };

interface UIStore {
  view: View;
  history: View[];
  go: (v: View) => void;
  back: () => void;
  canGoBack: () => boolean;
}

export const useUIStore = create<UIStore>((set, get) => ({
  view: { name: "home" },
  history: [],
  go: (v) =>
    set((s) => ({
      view: v,
      history: [...s.history, s.view].slice(-30),
    })),
  back: () => {
    const { history } = get();
    if (history.length === 0) return;
    const prev = history[history.length - 1];
    set({ view: prev, history: history.slice(0, -1) });
  },
  canGoBack: () => get().history.length > 0,
}));
