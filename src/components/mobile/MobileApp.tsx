"use client";

// Hope's Musicbox — In-browser mobile preview.
//
// Renders a phone bezel containing a faithful, interactive mockup of the
// React Native app. It reuses the SAME Zustand player store as the web app,
// so tapping play actually streams real audio through the hidden <audio>
// element — this is a live, playable preview, not a screenshot.
//
// The mobile app's real source lives in /mobile (Expo + RN). This component
// is the DOM mirror that runs in the Next.js preview sandbox so you can see
// the mobile UX without a device.

import { useState } from "react";
import { cn } from "@/lib/utils";
import { useMobileNav } from "@/store/mobileNavStore";
import { MobileHomeScreen } from "./screens/MobileHomeScreen";
import { MobileSearchScreen } from "./screens/MobileSearchScreen";
import { MobileLibraryScreen } from "./screens/MobileLibraryScreen";
import { MobileAlbumScreen } from "./screens/MobileAlbumScreen";
import { MobilePlaylistScreen } from "./screens/MobilePlaylistScreen";
import { MobileVocalistScreen } from "./screens/MobileVocalistScreen";
import { MobileArtistScreen } from "./screens/MobileArtistScreen";
import { MobileNowPlayingScreen } from "./screens/MobileNowPlayingScreen";
import { MobileMiniPlayer } from "./screens/MobileMiniPlayer";
import { MobileTabBar } from "./screens/MobileTabBar";
import { MobileStatusBar } from "./screens/MobileStatusBar";
import {
  Home,
  Search,
  Library as LibraryIcon,
  ChevronLeft,
} from "lucide-react";

export function MobileApp() {
  const view = useMobileNav((s) => s.view);
  const tab = useMobileNav((s) => s.tab);
  const goTab = useMobileNav((s) => s.goTab);
  const back = useMobileNav((s) => s.back);
  const canGoBack = useMobileNav((s) => s.history.length > 0);
  const openNowPlaying = useMobileNav((s) => s.openNowPlaying);
  const [nowPlayingOpen, setNowPlayingOpen] = useState(false);

  const isTabScreen =
    view.name === "home" || view.name === "search" || view.name === "library";

  return (
    <div className="flex min-h-screen w-full items-center justify-center bg-background/60 p-4">
      {/* Phone bezel */}
      <div className="relative h-[844px] w-[390px] max-h-[95vh] shrink-0 overflow-hidden rounded-[44px] border-[10px] border-[#1a1620] bg-[#0d0b12] shadow-2xl">
        {/* Notch */}
        <div className="absolute left-1/2 top-0 z-30 h-7 w-36 -translate-x-1/2 rounded-b-2xl bg-[#1a1620]" />

        {/* Status bar */}
        <MobileStatusBar />

        {/* Screen content */}
        <div className="musicbox-scroll absolute inset-0 top-7 bottom-0 overflow-y-auto">
          {/* Back button for detail screens */}
          {!isTabScreen && (
            <button
              onClick={back}
              className="absolute left-3 top-3 z-20 flex h-9 w-9 items-center justify-center rounded-full text-foreground/80 hover:bg-white/10"
              aria-label="Back"
            >
              <ChevronLeft className="h-6 w-6" />
            </button>
          )}

          <div className="min-h-full pb-28">
            {view.name === "home" && <MobileHomeScreen />}
            {view.name === "search" && <MobileSearchScreen />}
            {view.name === "library" && <MobileLibraryScreen />}
            {view.name === "album" && (
              <MobileAlbumScreen key={view.id} id={view.id} />
            )}
            {view.name === "playlist" && (
              <MobilePlaylistScreen key={view.id} id={view.id} />
            )}
            {view.name === "vocalist" && (
              <MobileVocalistScreen key={view.id} id={view.id} />
            )}
            {view.name === "artist" && (
              <MobileArtistScreen key={view.id} id={view.id} />
            )}
          </div>

          {/* Mini player (above tab bar) */}
          <MobileMiniPlayer onOpen={() => setNowPlayingOpen(true)} />
        </div>

        {/* Bottom tab bar (only on tab screens) */}
        {isTabScreen && !nowPlayingOpen && (
          <MobileTabBar
            tab={tab}
            onTab={(t) => goTab(t)}
            tabs={[
              { key: "home", label: "Home", icon: Home },
              { key: "search", label: "Search", icon: Search },
              { key: "library", label: "Library", icon: LibraryIcon },
            ]}
          />
        )}

        {/* Full-screen Now Playing overlay */}
        {nowPlayingOpen && (
          <MobileNowPlayingScreen onClose={() => setNowPlayingOpen(false)} />
        )}

        {/* Home indicator */}
        <div className="pointer-events-none absolute bottom-1 left-1/2 z-30 h-1 w-32 -translate-x-1/2 rounded-full bg-white/30" />
      </div>

      {/* Side caption (visible on wide screens) */}
      <div className="ml-8 hidden max-w-xs lg:block">
        <h2 className="text-lg font-bold">Mobile preview</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          A live, interactive mockup of the React Native app in{" "}
          <code className="rounded bg-white/10 px-1">/mobile</code>. Same API,
          same purple theme, same Range-streamed audio — tap a song and it
          really plays.
        </p>
        <p className="mt-3 text-xs text-muted-foreground">
          Tap the bottom tabs, open an album, tap the mini-player for the full
          Now Playing screen. The actual Expo app builds from the same screens
          (see{" "}
          <code className="rounded bg-white/10 px-1">mobile/README.md</code>).
        </p>
      </div>
    </div>
  );
}

// Re-export for convenience
export { openNowPlaying } from "@/store/mobileNavStore";
