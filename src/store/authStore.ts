// Hope's Musicbox — Auth store (Zustand)
// Tracks login state client-side. The JWT also lives in an httpOnly cookie set by
// the server, so reads/upload work even across reloads; this store just powers the UI.

import { create } from "zustand";
import { api, setToken } from "@/lib/api/client";

interface AuthStore {
  status: "loading" | "authenticated" | "unauthenticated";
  login: (password: string) => Promise<void>;
  logout: () => void;
  refresh: () => Promise<void>;
}

export const useAuthStore = create<AuthStore>((set) => ({
  status: "loading",
  login: async (password) => {
    const { token } = await api.login(password);
    setToken(token);
    if (typeof window !== "undefined")
      localStorage.setItem("musicbox_token", token);
    set({ status: "authenticated" });
  },
  logout: () => {
    setToken(null);
    if (typeof window !== "undefined")
      localStorage.removeItem("musicbox_token");
    set({ status: "unauthenticated" });
  },
  refresh: async () => {
    try {
      const { authenticated } = await api.me();
      set({ status: authenticated ? "authenticated" : "unauthenticated" });
    } catch {
      set({ status: "unauthenticated" });
    }
  },
}));
