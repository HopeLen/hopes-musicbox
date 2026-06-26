// Hope's Musicbox — small store to drive the "Add to playlist" dialog from any song row.

import { create } from "zustand";
import type { SongDTO } from "@/lib/types";

interface AddToPlaylistStore {
  song: SongDTO | null;
  open: (song: SongDTO) => void;
  close: () => void;
}

export const useAddToPlaylist = create<AddToPlaylistStore>((set) => ({
  song: null,
  open: (song) => set({ song }),
  close: () => set({ song: null }),
}));
