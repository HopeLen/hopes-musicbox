// Hope's Musicbox (mobile) — Auth store.
import { create } from "zustand";
import { api, setToken, loadStoredToken } from "../api/client";

interface AuthStore {
  status: "loading" | "authenticated" | "unauthenticated";
  login: (password: string) => Promise<void>;
  logout: () => void;
  refresh: () => Promise<void>;
  init: () => Promise<void>;
}

export const useAuthStore = create<AuthStore>((set) => ({
  status: "loading",
  init: async () => {
    const stored = await loadStoredToken();
    if (stored) setToken(stored);
    await get().refresh();
  },
  login: async (password) => {
    const { token } = await api.login(password);
    setToken(token);
    set({ status: "authenticated" });
  },
  logout: () => {
    setToken(null);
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

// `get` helper (defined after create to avoid TDZ).
function get() {
  return useAuthStore.getState();
}
