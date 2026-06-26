"use client";

// Hope's Musicbox — main app shell (single `/` route).
//
// Layout: fixed Sidebar (left) · scrollable MainContent (center) · fixed BottomBar.
// The hidden <audio> lives at this top level so playback survives view changes.
// View routing is in-memory via useUIStore (only `/` is exposed to the browser).

import { useEffect, useState } from "react";
import { useUIStore } from "@/store/uiStore";
import { useAuthStore } from "@/store/authStore";
import { setToken } from "@/lib/api/client";
import { AudioPlayer } from "@/components/musicbox/AudioPlayer";
import { Sidebar } from "@/components/musicbox/Sidebar";
import { BottomBar } from "@/components/musicbox/BottomBar";
import { LoginScreen } from "@/components/musicbox/LoginScreen";
import { MobileApp } from "@/components/mobile/MobileApp";
import { HomeView } from "@/components/musicbox/views/HomeView";
import { SearchView } from "@/components/musicbox/views/SearchView";
import { LibraryView } from "@/components/musicbox/views/LibraryView";
import { AlbumView } from "@/components/musicbox/views/AlbumView";
import { PlaylistView } from "@/components/musicbox/views/PlaylistView";
import { ArtistView } from "@/components/musicbox/views/ArtistView";
import { VocalistView } from "@/components/musicbox/views/VocalistView";
import { Button } from "@/components/ui/button";
import { LogIn, Music2, Menu, X, Smartphone, Monitor } from "lucide-react";

export default function Home() {
  const view = useUIStore((s) => s.view);
  const authStatus = useAuthStore((s) => s.status);
  const refresh = useAuthStore((s) => s.refresh);
  const [loginOpen, setLoginOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [device, setDevice] = useState<"web" | "mobile">("web");

  // Persist/restore token across reloads (in-memory + localStorage mirror).
  useEffect(() => {
    const stored =
      typeof window !== "undefined"
        ? localStorage.getItem("musicbox_token")
        : null;
    if (stored) setToken(stored);
    refresh();
  }, [refresh]);

  // Keep token in localStorage when auth changes.
  useEffect(() => {
    if (authStatus === "authenticated") {
      // token is already in memory from login or refresh; mirror it.
      const t = localStorage.getItem("musicbox_token");
      if (t) setToken(t);
    }
    if (authStatus === "unauthenticated") {
      localStorage.removeItem("musicbox_token");
    }
  }, [authStatus]);

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-background text-foreground">
      {/* Hidden audio element bound to the player store — top-level so it never unmounts.
          Shared by BOTH the web layout and the mobile preview, so playback is
          continuous when you flip between them. */}
      <AudioPlayer />

      {/* Mobile preview takes over the whole viewport */}
      {device === "mobile" ? (
        <div className="flex flex-1 flex-col overflow-hidden">
          <header className="flex items-center justify-between gap-3 border-b border-sidebar-border bg-sidebar/60 px-4 py-2.5">
            <div className="flex items-center gap-2">
              <div className="flex h-7 w-7 items-center justify-center rounded-full bg-primary text-primary-foreground">
                <Music2 className="h-3.5 w-3.5" />
              </div>
              <span className="text-sm font-bold">Mobile preview</span>
              <span className="hidden text-xs text-muted-foreground sm:inline">
                · React Native app mirror (real audio plays)
              </span>
            </div>
            <div className="flex items-center gap-2">
              <DeviceToggle device={device} setDevice={setDevice} />
              {authStatus === "unauthenticated" ? (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setLoginOpen(true)}
                >
                  <LogIn className="mr-2 h-4 w-4" /> Login
                </Button>
              ) : (
                <div className="flex items-center gap-2 rounded-full bg-primary/15 px-3 py-1 text-xs font-medium text-primary">
                  <span className="h-1.5 w-1.5 rounded-full bg-primary" /> Admin
                </div>
              )}
            </div>
          </header>
          <MobileApp />
          <LoginScreen open={loginOpen} onOpenChange={setLoginOpen} />
        </div>
      ) : (
        <>
          {/* Main row: sidebar + content */}
          <div className="flex flex-1 overflow-hidden">
            {/* Desktop sidebar */}
            <div className="hidden w-72 shrink-0 md:block lg:w-80">
              <Sidebar />
            </div>

            {/* Mobile sidebar drawer */}
            {mobileNavOpen && (
              <div className="fixed inset-0 z-50 md:hidden">
                <div
                  className="absolute inset-0 bg-black/60"
                  onClick={() => setMobileNavOpen(false)}
                />
                <div className="absolute left-0 top-0 h-full w-72 bg-sidebar p-2">
                  <button
                    onClick={() => setMobileNavOpen(false)}
                    className="absolute right-2 top-2 z-10 flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground hover:bg-white/10"
                    aria-label="Close menu"
                  >
                    <X className="h-4 w-4" />
                  </button>
                  <Sidebar />
                </div>
              </div>
            )}

            {/* Content column */}
            <main className="flex flex-1 flex-col overflow-hidden">
              {/* Top bar */}
              <header className="flex items-center justify-between gap-3 px-4 py-3 sm:px-6">
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => setMobileNavOpen(true)}
                    className="flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground hover:bg-white/10 hover:text-foreground md:hidden"
                    aria-label="Open menu"
                  >
                    <Menu className="h-5 w-5" />
                  </button>
                  <div className="flex items-center gap-2 md:hidden">
                    <div className="flex h-7 w-7 items-center justify-center rounded-full bg-primary text-primary-foreground">
                      <Music2 className="h-3.5 w-3.5" />
                    </div>
                    <span className="text-sm font-bold">Musicbox</span>
                  </div>
                  <BreadcrumbView />
                </div>

                <div className="flex items-center gap-2">
                  <DeviceToggle device={device} setDevice={setDevice} />
                  {authStatus === "unauthenticated" && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setLoginOpen(true)}
                    >
                      <LogIn className="mr-2 h-4 w-4" /> Admin login
                    </Button>
                  )}
                  {authStatus === "authenticated" && (
                    <div className="flex items-center gap-2 rounded-full bg-primary/15 px-3 py-1 text-xs font-medium text-primary">
                      <span className="h-1.5 w-1.5 rounded-full bg-primary" />{" "}
                      Admin
                    </div>
                  )}
                </div>
              </header>

              {/* Scrollable view */}
              <div className="musicbox-scroll flex-1 overflow-y-auto px-4 pb-6 sm:px-6 lg:px-8">
                <div className="mx-auto max-w-7xl py-2">{renderView(view)}</div>
              </div>
            </main>
          </div>

          {/* Fixed bottom player */}
          <BottomBar />

          <LoginScreen open={loginOpen} onOpenChange={setLoginOpen} />
        </>
      )}
    </div>
  );
}

function BreadcrumbView() {
  const view = useUIStore((s) => s.view);
  const label =
    view.name === "home"
      ? "Home"
      : view.name === "search"
        ? "Search"
        : view.name === "library"
          ? view.tab === "albums"
            ? "Library · Albums"
            : view.tab === "artists"
              ? "Library · Artists"
              : view.tab === "vocalists"
                ? "Library · Vocalists"
                : view.tab === "playlists"
                  ? "Library · Playlists"
                  : "Library · Songs"
          : view.name === "album"
            ? "Album"
            : view.name === "playlist"
              ? "Playlist"
              : view.name === "artist"
                ? "Artist"
                : view.name === "vocalist"
                  ? "Vocalist"
                  : "";
  return (
    <span className="hidden text-sm font-semibold text-muted-foreground sm:inline">
      {label}
    </span>
  );
}

function renderView(view: ReturnType<typeof useUIStore.getState>["view"]) {
  switch (view.name) {
    case "home":
      return <HomeView />;
    case "search":
      return <SearchView initialQuery={view.query} />;
    case "library":
      return <LibraryView initialTab={view.tab} />;
    case "album":
      return <AlbumView key={view.id} id={view.id} />;
    case "playlist":
      return <PlaylistView key={view.id} id={view.id} />;
    case "artist":
      return <ArtistView key={view.id} id={view.id} />;
    case "vocalist":
      return <VocalistView key={view.id} id={view.id} />;
    default:
      return <HomeView />;
  }
}

function DeviceToggle({
  device,
  setDevice,
}: {
  device: "web" | "mobile";
  setDevice: (d: "web" | "mobile") => void;
}) {
  return (
    <div className="flex items-center rounded-full bg-white/5 p-0.5 text-xs">
      <button
        onClick={() => setDevice("web")}
        className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 font-medium transition-colors ${
          device === "web"
            ? "bg-white/10 text-foreground"
            : "text-muted-foreground"
        }`}
        aria-label="Desktop view"
      >
        <Monitor className="h-3.5 w-3.5" />
        <span className="hidden sm:inline">Web</span>
      </button>
      <button
        onClick={() => setDevice("mobile")}
        className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 font-medium transition-colors ${
          device === "mobile"
            ? "bg-primary text-primary-foreground"
            : "text-muted-foreground"
        }`}
        aria-label="Mobile view"
      >
        <Smartphone className="h-3.5 w-3.5" />
        <span className="hidden sm:inline">Mobile</span>
      </button>
    </div>
  );
}
