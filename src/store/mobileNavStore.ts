// Hope's Musicbox — Mobile preview navigation store.
// Mirrors the RN app's React Navigation structure: tabs (home/search/library)
// + a stack for detail screens + a modal NowPlaying overlay.

import { create } from "zustand";

export type MobileTab = "home" | "search" | "library";

export type MobileView =
  | { name: "home" }
  | { name: "search" }
  | { name: "library" }
  | { name: "album"; id: string }
  | { name: "playlist"; id: string }
  | { name: "vocalist"; id: string }
  | { name: "artist"; id: string };

interface MobileNavStore {
  view: MobileView;
  tab: MobileTab;
  history: MobileView[];
  goTab: (t: MobileTab) => void;
  push: (v: MobileView) => void;
  back: () => void;
  openNowPlaying: () => void;
  nowPlayingOpen: boolean;
  closeNowPlaying: () => void;
}

export const useMobileNav = create<MobileNavStore>((set, get) => ({
  view: { name: "home" },
  tab: "home",
  history: [],
  nowPlayingOpen: false,
  goTab: (t) =>
    set((s) => ({
      tab: t,
      view: { name: t },
      history:
        s.view.name === t ? s.history : [...s.history, s.view].slice(-30),
    })),
  push: (v) =>
    set((s) => ({ view: v, history: [...s.history, s.view].slice(-30) })),
  back: () => {
    const { history } = get();
    if (history.length === 0) {
      set({ view: { name: get().tab } });
      return;
    }
    const prev = history[history.length - 1];
    set({ view: prev, history: history.slice(0, -1) });
  },
  openNowPlaying: () => set({ nowPlayingOpen: true }),
  closeNowPlaying: () => set({ nowPlayingOpen: false }),
}));

export function openNowPlaying() {
  useMobileNav.getState().openNowPlaying();
}
