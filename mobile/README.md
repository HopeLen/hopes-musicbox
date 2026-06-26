# Hope's Musicbox — Mobile (React Native / Expo)

A first-class mobile client for Hope's Musicbox. Consumes the exact same REST
API as the web app — browse, search, stream (with seeking), manage playlists,
and (when logged in as admin) the full experience.

## Tech stack

- **Expo SDK 52** + React Native 0.76 (New Architecture enabled)
- **React Navigation 6** — bottom tabs + native stack
- **react-native-track-player 4** — native audio queue, HTTP Range-seeking,
  background playback, lock-screen / media-session controls
- **Zustand** — player + auth state (mirrors the web app's store shape)
- **expo-secure-store** — JWT storage in the device keychain/keystore
- **expo-image** — fast cached artwork
- **lucide-react-native** — icons

## Project structure

```
mobile/
├── app.json               # Expo config (dark theme, background audio)
├── babel.config.js
├── package.json
├── tsconfig.json
├── src/
│   ├── App.tsx            # Entry — boots TrackPlayer + auth, renders nav
│   ├── config.ts          # API_BASE_URL (point at your deployed backend)
│   ├── theme.ts           # Purple-accent dark theme (matches web)
│   ├── types.ts           # DTO types (identical to web's src/lib/types.ts)
│   ├── api/
│   │   └── client.ts      # fetch wrapper + JWT + all endpoints + streamUrl()
│   ├── store/
│   │   ├── playerStore.ts # Zustand player store bound to TrackPlayer
│   │   ├── authStore.ts   # login/logout/refresh
│   │   └── playbackService.ts  # registers TrackPlayer event -> store bridge
│   ├── navigation/
│   │   └── RootNavigator.tsx   # Tabs (Home/Search/Library) + stack + modals
│   ├── components/
│   │   ├── ArtworkImage.tsx    # image + gradient fallback
│   │   ├── SongRow.tsx         # tappable row with play overlay + eq bars
│   │   ├── MediaCard.tsx       # album / playlist grid card
│   │   └── MiniPlayer.tsx      # above the tab bar, opens NowPlaying
│   └── screens/
│       ├── HomeScreen.tsx      # greeting, stats, top songs/vocalists, recent
│       ├── SearchScreen.tsx    # debounced cross-library search
│       ├── LibraryScreen.tsx   # tabbed: Albums/Artists/Vocalists/Playlists/Songs
│       ├── AlbumScreen.tsx     # hero + track list + big Play
│       ├── PlaylistScreen.tsx  # hero + tracks + remove/delete
│       ├── ArtistScreen.tsx    # avatar + albums + songs
│       ├── VocalistScreen.tsx  # avatar + "Appears on" + songs
│       ├── NowPlayingScreen.tsx# full-screen player (art, scrub, volume, shuffle/repeat)
│       └── LoginScreen.tsx     # admin password modal
```

## Setup & run

### Prerequisites

- Node 20+, the Expo CLI (`npm i -g expo-cli`), and either:
  - An Android emulator / iOS simulator, **or**
  - The **Expo Go** app on your phone (scan the QR code)

### Configure the backend URL

Edit [`src/config.ts`](src/config.ts):

```ts
// For a local Next.js dev server on your LAN (devices can't reach localhost):
export const API_BASE_URL = "http://192.168.1.50:3000";

// For your deployed instance:
export const API_BASE_URL = "https://hopes-musicbox.mydomain.com";
```

Or set it via env (Expo reads `EXPO_PUBLIC_*` at build time):

```bash
EXPO_PUBLIC_API_BASE_URL=https://hopes-musicbox.mydomain.com npx expo start
```

### Install & start

```bash
cd mobile
npm install
npx expo start
```

Then press `i` (iOS simulator), `a` (Android emulator), or scan the QR with
Expo Go. The app boots, loads any saved JWT from secure storage, and lands on
the Home tab.

### Logging in

Tap any "Login" affordance (or attempt a protected action) → enter the
`MUSICBOX_ADMIN_PASSWORD` from your backend's `.env`. The JWT is stored in
`expo-secure-store` (Keychain on iOS, EncryptedSharedPreferences on Android)
and survives app restarts.

## How playback works

`react-native-track-player` manages a native audio queue. When you tap a song:

1. `usePlayerStore.playSong(song, queue)` calls `TrackPlayer.reset()` then
   `TrackPlayer.add(tracks)` where each track's `url` is
   `${API_BASE_URL}/api/songs/<id>/stream`.
2. TrackPlayer's native layer issues an HTTP request **with Range headers** to
   the backend — exactly the same `206 Partial Content` streaming the web
   `<audio>` element uses. Seeking calls `TrackPlayer.seekTo(seconds)`, which
   triggers a new Range request server-side.
3. The `playbackService` (registered in `App.tsx`) listens for
   `PlaybackState` / `PlaybackProgressUpdated` / `PlaybackTrackChanged`
   events and pushes them into the Zustand store, so every React component
   stays in sync declaratively.
4. `Remote*` events (lock-screen play/pause/next/prev/seek) are wired to the
   same store actions — so hardware keys & the iOS Control Center / Android
   notification controls work.
5. `app.json` declares `UIBackgroundModes: ["audio"]` (iOS) so audio keeps
   playing when the app is backgrounded.

## What's the same as the web app

- **API contract** — identical endpoints, identical DTOs (`types.ts` is a copy
  of the web's `src/lib/types.ts`).
- **Theme** — same purple accent, same dark surfaces.
- **Streaming** — same Range-request handler serves both clients.
- **Auth** — same JWT, same password.

## What's different / native-specific

- **No file upload / YouTube import UI** in the mobile app (you typically
  ingest from the web admin). The API endpoints exist and work, but building
  a mobile file-picker + upload progress UI was deliberately omitted to keep
  the app focused on listening. You can still add it later by calling
  `api.upload(...)` with a `FormData` from `expo-document-picker`.
- **No song editing UI** in v1 — same reason. The `api.updateSong()` method
  is wired and ready.
- **TrackPlayer instead of `<audio>`** — the store API is intentionally
  similar (`playSong`, `togglePlay`, `next`, `seek`), but the underlying
  engine is native, which gives you background audio + lock-screen controls
  for free.

## Building for release

```bash
# Install EAS
npm i -g eas-cli
eas login

# Configure
eas build:configure

# Build for iOS / Android
eas build --platform ios
eas build --platform android
```

Set `EXPO_PUBLIC_API_BASE_URL` in your EAS environment (or hardcode it in
`config.ts`) before building — once compiled, the URL can't change.

## Troubleshooting

- **"Network request failed"** — the device can't reach `API_BASE_URL`. Use
  your machine's LAN IP (not `localhost`) for local dev. Make sure your
  phone is on the same WiFi as the dev server.
- **Audio won't play on Android** — check that `android:usesCleartextTraffic`
  is enabled (it is, via `app.json`'s `NSAppTransportSecurity` /
  `expo-properties`). If your backend is plain HTTP, this is required.
- **TrackPlayer not initializing** — make sure `registerPlaybackService()` is
  called at module scope (it is, in `App.tsx`), not inside a component.
- **Seeking is slow** — the backend streams from local disk via
  `fs.createReadStream({start,end})`; seeking should be instant. If it isn't,
  check your server's disk I/O.
