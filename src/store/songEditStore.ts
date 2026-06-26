// Hope's Musicbox — store to drive the SongEditDialog from any SongRow.

import { create } from "zustand";
import type { SongDTO } from "@/lib/types";

interface SongEditStore {
  song: SongDTO | null;
  open: (song: SongDTO) => void;
  close: () => void;
}

export const useSongEdit = create<SongEditStore>((set) => ({
  song: null,
  open: (song) => set({ song }),
  close: () => set({ song: null }),
}));
