# Hope's Musicbox

A self-hosted, personal music streaming application — your own private Spotify.
Built for a single user (you) who uploads and listens to music, but exposed
securely to the internet so you can reach it from anywhere. API-first so a
React Native mobile app can be added later.

> **This repository contains two faithful implementations of the same product:**
>
> 1. **`/` (the live app)** — a Next.js 16 App Router implementation that runs
>    in this preview/sandbox environment. It is the running, browsable app you
>    see in the Preview Panel. Every feature works here.
> 2. **`deploy/`** — the production self-hosting reference stack exactly as
>    originally specified: a Turborepo monorepo with a separate Express +
>    Prisma + PostgreSQL backend, a React + Vite frontend, Caddy reverse
>    proxy, and a Cloudflare Tunnel sidecar — all orchestrated by
>    `docker-compose.yml`. The Express backend in `deploy/apps/api/src/index.ts`
>    is a complete (~1,300-line) port of the same API.
>
> Both share the exact same data model, API contract, and streaming logic, so
> the live app is a faithful preview of what `docker compose up` will give you
> on your home lab.

> **Can't self-host?** The app also ships as a single Docker container
> (`Dockerfile`) with ffmpeg + yt-dlp bundled, ready to deploy on **Fly.io**
> (free tier), **Railway**, **Render**, or any **VPS** (Oracle Cloud free
> tier, Hetzner, DigitalOcean). See **[`deploy/cloud/README.md`](deploy/cloud/README.md)**
> for step-by-step cloud deployment instructions.

---

## Table of Contents

1. [What it does (feature tour)](#what-it-does-feature-tour)
2. [Architecture & design decisions](#architecture--design-decisions)
3. [The data model](#the-data-model)
4. [The API (REST, API-first)](#the-api-rest-api-first)
5. [Audio streaming — how Range requests work](#audio-streaming--how-range-requests-work)
6. [YouTube import](#youtube-import)
7. [Vocalists (the Touhou-circle problem)](#vocalists-the-touhou-circle-problem)
8. [Authentication & security model](#authentication--security-model)
9. [The frontend (Spotify-like UI)](#the-frontend-spotify-like-ui)
10. [State management & uninterrupted playback](#state-management--uninterrupted-playback)
11. [Project structure](#project-structure)
12. [Running locally (the live Next.js app)](#running-locally-the-live-nextjs-app)
13. [Production self-hosting (the `deploy/` stack)](#production-self-hosting-the-deploy-stack)
14. [**Cloud deployment (Fly.io / Railway / VPS)**](#cloud-deployment-flyio--railway--vps)
15. [Configuration reference (environment variables)](#configuration-reference-environment-variables)
16. [Backing up & maintaining your library](#backing-up--maintaining-your-library)
17. [Adding a React Native mobile app later](#adding-a-react-native-mobile-app-later)
18. [Troubleshooting](#troubleshooting)
19. [Roadmap / known limits](#roadmap--known-limits)

---

## What it does (feature tour)

- **Upload audio files** (MP3, FLAC, OGG, WAV, M4A, AAC). The backend parses
  the file with [`music-metadata`](https://www.npmjs.com/package/music-metadata)
  and auto-extracts **title, artist, album, duration, and embedded cover art**.
  You can override any field.
- **Import from YouTube** by pasting a URL. The backend runs
  [`yt-dlp`](https://github.com/yt-dlp/yt-dlp) to fetch the audio, convert it
  to MP3, embed the thumbnail as cover art, and add it to your library with
  the same metadata pipeline as a file upload.
- **Stream with seek/scrub** through the HTML5 `<audio>` element. The backend
  implements true HTTP **Range requests (206 Partial Content)** using
  `fs.createReadStream({ start, end })` — the file is never loaded fully into
  memory, so seeking is instant even on long tracks.
- **Organize**: Artists, Albums, Playlists, and **Vocalists** (guest singers).
  A song can belong to an album, appear in many playlists, and feature many
  vocalists (many-to-many).
- **Browse by vocalist** — built for Touhou circle music, where one vocalist
  often sings across many different circles/albums. You add vocalists
  manually (uploaders don't include that info), then browse/filter by them.
- **Edit any song's tags** after the fact (fix a typo, reassign an album,
  fix the vocalist list) via the Edit Song dialog.
- **Spotify-like UI**: left sidebar (nav + playlists), scrollable main area
  (grids of album/playlist cards), fixed bottom bar (now-playing, transport,
  progress, volume). Dark theme with a **purple accent**.
- **Playback survives navigation** — the `<audio>` element lives at the top of
  the React tree, above the view router, so clicking around never interrupts
  the music.
- **Search** across songs, albums, artists, and vocalists in one place.
- **Rate limiting** on every `/api/*` route to blunt abuse if the URL leaks.
- **Single-user admin auth** — one password (hashed with bcrypt) gates all
  write operations. Reads (browsing, streaming) are open so guests can listen
  if you share the URL.

---

## Architecture & design decisions

### Why two implementations?

The original spec asked for a Turborepo monorepo with a separate Express
backend, PostgreSQL, React+Vite frontend, Caddy, and Cloudflare Tunnels.
That is the right architecture for production self-hosting, but it is heavy
to run in a single-process preview sandbox.

So the product is implemented twice against the **same contract**:

| Concern       | Live app (`/`)                     | Production (`deploy/`)             |
| ------------- | ---------------------------------- | ---------------------------------- |
| Framework     | Next.js 16 App Router (API routes) | Express 4                          |
| DB            | SQLite (Prisma)                    | PostgreSQL 15 (Prisma)             |
| Frontend      | React 19 (RSC + client components) | React + Vite SPA                   |
| Reverse proxy | (sandbox Caddy on `:81`)           | Caddy (auto HTTPS)                 |
| Process model | one `next dev` process             | docker-compose (5 services)        |
| Storage       | `storage/audio`, `storage/artwork` | `/mnt/musicbox/{audio,artwork,db}` |

The **Prisma schema**, the **DTO types** (`src/lib/types.ts` ↔
`deploy/packages/shared/src/types.ts`), the **streaming logic**, and the
**upload/metadata-extraction logic** are identical. The live app is a real,
working preview of the production stack.

### Why API-first?

Every piece of UI talks to a REST endpoint under `/api/*`. Nothing is a
server action or a direct DB call from a component. This means:

- A React Native app can hit the exact same endpoints later (see
  [Adding a mobile app](#adding-a-react-native-mobile-app-later)).
- The frontend and backend can be scaled/replaced independently.
- The contract is explicit and documented in `GET /api`.

### Why local filesystem storage (not S3/R2)?

You asked for it — and for a personal music library it's the right call:

- Zero ongoing cost (no egress fees for streaming your own files).
- Your music stays on your hardware.
- Simple backup story (one directory tree).
- Range streaming is just `fs.createReadStream` — no presigned URLs, no
  object-store latency.

The trade-off is that storage is tied to one host. If you ever want to move
to object storage, only `src/lib/storage.ts` (or the Express equivalent)
needs to change; everything above it is storage-agnostic.

### Why SQLite in the live app but PostgreSQL in production?

SQLite is perfect for a single-process preview — zero config, one file.
PostgreSQL is the right choice for the production container stack because it
handles concurrent connections from the backend + future workers and has
better story for backups/replication. Prisma makes the switch a one-line
`provider` change in `schema.prisma`; the queries are identical.

---

## The data model

Defined in [`prisma/schema.prisma`](prisma/schema.prisma) (live) and
[`deploy/apps/api/prisma/schema.prisma`](deploy/apps/api/prisma/schema.prisma)
(production, PostgreSQL).

```
Song ─┬─< SongOnAlbum >─ Album ── Artist
      ├─< SongOnPlaylist >─ Playlist
      └─< SongOnVocalist >─ Vocalist
```

| Model              | Purpose                                   | Key fields                                                                                       |
| ------------------ | ----------------------------------------- | ------------------------------------------------------------------------------------------------ |
| **Song**           | One audio track                           | `id`, `title`, `duration` (sec), `audioUrl` (relative path), `mimeType`, `playCount`, `artistId` |
| **Artist**         | A circle / band / performer               | `id`, `name` (unique), `imageUrl`                                                                |
| **Album**          | A release                                 | `id`, `title`, `releaseYear?`, `imageUrl?`, `artistId?`                                          |
| **Playlist**       | A user-curated list                       | `id`, `name`, `description?`, `imageUrl?`                                                        |
| **Vocalist**       | A (often guest) singer                    | `id`, `name` (unique), `imageUrl?`                                                               |
| **SongOnAlbum**    | Junction: song ∈ album with `trackNumber` | `(songId, albumId)` PK                                                                           |
| **SongOnPlaylist** | Junction: song ∈ playlist with `order`    | `(songId, playlistId)` PK                                                                        |
| **SongOnVocalist** | Junction: song features vocalist (M:N)    | `(songId, vocalistId)` PK                                                                        |

**Design notes:**

- `audioUrl` stores a **relative** filename (e.g. `abc123.mp3`), not an
  absolute path. The storage root is resolved at runtime from
  `MUSICBOX_AUDIO_DIR`. This keeps the DB portable across hosts.
- An `Artist` is the _circle/band_ (e.g. "IOSYS"). A `Vocalist` is a
  _singer_ (e.g. "3L"). A Touhou track is typically: one circle (Artist),
  on one album, featuring one or more guest vocalists. That's why
  vocalists are a separate many-to-many, not a field on Song.
- All junctions use `onDelete: Cascade` — deleting a song removes its
  membership in albums/playlists/vocalists automatically; the audio file
  on disk is also removed by the delete route.

---

## The API (REST, API-first)

Base URL: `/api` (the live app and the production Caddy reverse-proxy both
serve it at this prefix). All responses are JSON except the stream and
artwork endpoints (binary).

### Auth

| Method | Path              | Auth | Body / Query   | Returns                                                        |
| ------ | ----------------- | ---- | -------------- | -------------------------------------------------------------- |
| `POST` | `/api/auth/login` | —    | `{ password }` | `{ token, expiresAt }` + sets `musicbox_token` httpOnly cookie |
| `GET`  | `/api/auth/me`    | —    | —              | `{ authenticated: bool }`                                      |

### Ingest

| Method | Path                  | Auth | Body                                                                                                                                                                     | Returns                                  |
| ------ | --------------------- | ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------- |
| `POST` | `/api/upload`         | ✅   | `multipart/form-data`: `file` (required) + optional `title`, `artist`, `album`, `albumArtist`, `releaseYear`, `trackNumber`, `vocalists` (repeatable or comma-separated) | `UploadResponse` (song + artist + album) |
| `POST` | `/api/import/youtube` | ✅   | `{ url, title?, artist?, album?, albumArtist?, releaseYear?, trackNumber?, vocalists?: string[] }`                                                                       | `UploadResponse`                         |

### Songs

| Method   | Path                    | Auth | Notes                                                                                      |
| -------- | ----------------------- | ---- | ------------------------------------------------------------------------------------------ |
| `GET`    | `/api/songs`            | —    | Query: `q`, `page`, `pageSize`, `artistId`, `albumId`, `vocalistId`. Paginated.            |
| `GET`    | `/api/songs/:id`        | —    | Single song with artist + album + vocalists                                                |
| `PATCH`  | `/api/songs/:id`        | ✅   | Edit title/artist/album/albumArtist/releaseYear/trackNumber; `vocalists` replaces the list |
| `DELETE` | `/api/songs/:id`        | ✅   | Removes song + audio file from disk                                                        |
| `GET`    | `/api/songs/:id/stream` | —    | **Range-streamed audio** (see below)                                                       |

### Albums / Artists / Vocalists / Playlists

| Method                                      | Path                                     | Auth |
| ------------------------------------------- | ---------------------------------------- | ---- |
| `GET` `/api/albums`                         | list (`?q=`, `?artistId=`)               | —    |
| `POST` `/api/albums`                        | create                                   | ✅   |
| `GET` `/api/albums/:id`                     | album + songs (ordered by trackNumber)   | —    |
| `DELETE` `/api/albums/:id`                  |                                          | ✅   |
| `GET` `/api/artists`                        | list (`?q=`)                             | —    |
| `GET` `/api/artists/:id`                    | artist + albums + songs                  | —    |
| `GET` `/api/vocalists`                      | list with song counts (`?q=`)            | —    |
| `GET` `/api/vocalists/:id`                  | vocalist + songs + albums they appear on | —    |
| `GET` `/api/playlists`                      | list (`?q=`)                             | —    |
| `POST` `/api/playlists`                     | create                                   | ✅   |
| `GET` `/api/playlists/:id`                  | playlist + songs (ordered)               | —    |
| `PATCH` `/api/playlists/:id`                | update name/description/image            | ✅   |
| `DELETE` `/api/playlists/:id`               |                                          | ✅   |
| `POST` `/api/playlists/:id/songs`           | add song `{ songId, order? }`            | ✅   |
| `DELETE` `/api/playlists/:id/songs?songId=` | remove song                              | ✅   |
| `PUT` `/api/playlists/:id/songs`            | reorder `{ order: string[] }`            | ✅   |

### Other

| Method | Path                     | Purpose                                                                       |
| ------ | ------------------------ | ----------------------------------------------------------------------------- |
| `GET`  | `/api/artwork/:filename` | Serve a stored cover-art image (cached)                                       |
| `GET`  | `/api/stats`             | Counts + recently added + top played + top vocalists (for the home dashboard) |
| `GET`  | `/api`                   | Service info + endpoint list                                                  |

### Rate limiting

`src/middleware.ts` applies an in-memory sliding-window limiter
(300 req/min/IP) to every `/api/*` route. On overflow it returns `429`
with a `Retry-After` header. This is the `express-rate-limit` equivalent
for the Next.js app; the Express production port uses `express-rate-limit`
directly with a tighter limit on `/api/auth/login`.

---

## Audio streaming — how Range requests work

This is the most critical feature and it is implemented in full, with no
shortcuts. Source: [`src/app/api/songs/[id]/stream/route.ts`](src/app/api/songs/[id]/stream/route.ts)
(live) and the equivalent handler in
[`deploy/apps/api/src/index.ts`](deploy/apps/api/src/index.ts) (production).

### The problem

An `<audio>` element playing a 10-minute, 60 MB MP3 must be able to **seek**
to any timestamp instantly. If the backend only supported returning the
whole file, seeking would either fail or require re-downloading from the
start. The web standard solution is **HTTP Range requests** (RFC 7233):
the client sends `Range: bytes=START-END` and the server replies with
`206 Partial Content` + just those bytes.

### The implementation

```ts
// 1. Look up the song + resolve its absolute path on disk.
const song = await db.song.findUnique({ where: { id } });
const filePath = resolveAudioPath(song.audioUrl); // MUSICBOX_AUDIO_DIR/<file>
const { size: fileSize } = await stat(filePath);

// 2. Parse the Range header. Examples:
//    Range: bytes=0-1023        -> first 1024 bytes
//    Range: bytes=5000-         -> from byte 5000 to end
//    Range: bytes=-500          -> last 500 bytes (suffix range)
const rangeHeader = req.headers.get("range");
const m = rangeHeader.match(/bytes=(\d*)-(\d*)/);
let start = parseInt(m[1], 10);
let end = m[2] ? parseInt(m[2], 10) : fileSize - 1;
if (end >= fileSize) end = fileSize - 1;

// 3. Stream ONLY that slice — never the whole file.
const nodeStream = createReadStream(filePath, { start, end });
const webStream = Readable.toWeb(nodeStream);

// 4. Reply 206 with the required headers.
return new Response(webStream, {
  status: 206,
  headers: {
    "Content-Range": `bytes ${start}-${end}/${fileSize}`,
    "Accept-Ranges": "bytes",
    "Content-Length": String(end - start + 1),
    "Content-Type": song.mimeType || "audio/mpeg",
  },
});
```

Key points:

- **`fs.createReadStream({ start, end })`** is the heart of it. The OS reads
  only the requested byte range from disk — seeking is O(1), not O(filesize).
- **`res.sendFile()` is deliberately NOT used** — it loads the whole file
  into memory before sending, which defeats the purpose for large files.
- **`Accept-Ranges: bytes`** tells the client the server supports ranges
  (the `<audio>` element checks this before attempting to seek).
- **Suffix ranges** (`bytes=-500`) are supported — some clients use them
  to probe the end of a file for metadata.
- **`416 Range Not Satisfiable`** is returned when `start >= fileSize`,
  with a `Content-Range: bytes */<size>` header so the client can recover.
- **Play count** is incremented only on the _first_ byte-range request
  (`bytes=0-` or no Range header), not on every seek — otherwise scrubbing
  would inflate the count.
- **No full-file buffering, no `Buffer.concat`, no `sendFile`.** Just a
  streaming pipe from disk to the HTTP response.

You can verify it with curl:

```bash
# First 1024 bytes:
curl -H "Range: bytes=0-1023" -o chunk.bin -D - \
  "https://your-domain/api/songs/<id>/stream"
# -> HTTP/1.1 206 Partial Content
# -> Content-Range: bytes 0-1023/609009
# -> Content-Length: 1024
# -> Accept-Ranges: bytes
# -> Content-Type: audio/mpeg
```

The `<audio>` element drives this automatically: on load it requests
`bytes=0-`, and on every seek it issues a new request with the new range.

---

## YouTube import

Source: [`src/lib/ytdlp.ts`](src/lib/ytdlp.ts) + [`src/app/api/import/youtube/route.ts`](src/app/api/import/youtube/route.ts).

### How it works

1. You paste a YouTube URL in the **Import from YouTube** dialog and
   optionally fill in metadata (title, artist/circle, album, vocalists).
2. `POST /api/import/youtube` spawns `yt-dlp` as a child process:
   ```
   yt-dlp -x --audio-format mp3 --audio-quality 0 \
          --embed-thumbnail --add-metadata --print-json <url>
   ```
   This extracts the best audio stream, transcodes to MP3 with ffmpeg,
   embeds the video thumbnail as cover art, and writes ID3 tags from the
   video metadata.
3. The downloaded MP3 is read into a buffer and passed through the **same
   `createSongFromBuffer` pipeline** as a file upload:
   - `music-metadata` parses the buffer for the true duration + embedded art.
   - Audio is saved to `MUSICBOX_AUDIO_DIR/<uuid>.mp3`.
   - Cover art is extracted to `MUSICBOX_ARTWORK_DIR/<uuid>.jpg`.
   - Artist/Album/Vocalist rows are upserted; the Song + junctions are
     created in a transaction.
4. The temp download directory is cleaned up.

### Bot-detection handling

YouTube increasingly challenges non-browser clients with a "Sign in to
confirm you're not a bot" page, **especially from cloud/datacenter IPs**.
The handler detects this and returns a friendly, actionable error:

> YouTube is blocking this download with a "confirm you are not a bot"
> challenge. This usually happens from cloud/datacenter IPs. Run yt-dlp
> from a residential connection, or set `MUSICBOX_YT_COOKIES` to a
> cookies.txt file exported from a logged-in browser.

On your home lab's residential IP, this almost never triggers. If it does,
export a cookies file (see [yt-dlp's cookies wiki](https://github.com/yt-dlp/yt-dlp/wiki/FAQ#how-do-i-pass-cookies-to-yt-dlp))
and set `MUSICBOX_YT_COOKIES=/path/to/cookies.txt`.

### What gets extracted automatically vs. manually

| Field           | Auto-extracted?        | Notes                                  |
| --------------- | ---------------------- | -------------------------------------- |
| Audio file      | ✅ yt-dlp              | MP3, best quality                      |
| Duration        | ✅ music-metadata      | Precise, from the MP3 frame headers    |
| Cover art       | ✅ `--embed-thumbnail` | The video thumbnail                    |
| Title           | ⚠️ video title         | Usually messy; override it             |
| Artist / Circle | ⚠️ channel name        | Often not the real circle; override it |
| Album           | ❌                     | Set manually if it belongs to one      |
| **Vocalists**   | ❌                     | **Always manual** — see below          |

---

## Vocalists (the Touhou-circle problem)

Touhou arrangements are released by **circles** (fan groups that function
like bands/labels), and individual tracks frequently feature **guest
vocalists** who sing on different circles' albums. You want to browse your
library by vocalist — "show me everything 3L sings on" — regardless of
which circle released it.

The problem: YouTube uploaders and ID3 tags almost never include vocalist
metadata in any consistent format, so it can't be reliably auto-extracted.
The solution in Hope's Musicbox:

1. **`Vocalist` is a first-class entity** with a many-to-many relation to
   `Song` (via `SongOnVocalist`). A song can have zero, one, or many
   vocalists.
2. **You add vocalists manually** at three points:
   - When **uploading a file** (the Upload dialog has a vocalists tag-input).
   - When **importing from YouTube** (same tag-input).
   - When **editing a song** after the fact (Edit Song dialog — the
     vocalist list is _replaced_ with whatever you enter).
3. The tag-input offers **autocomplete from your existing vocalists**, so
   you don't get typos/duplicates ("3L" vs "３Ｌ").
4. **Browse by vocalist**: the Library has a Vocalists tab, the Home page
   shows your top vocalists, and each vocalist has a detail view showing
   every song they appear on + the albums those songs come from.
5. **Search** matches vocalist names too.

The `Artist` field remains the circle/band. So a track might be:
`Artist: "IOSYS"`, `Album: "Touhou Bak chiroku"`, `Vocalists: ["3L",
"Ranko" ]`. You can browse by IOSYS (artist) or by 3L (vocalist) and find
this track either way.

---

## Authentication & security model

### Single-user admin

There is one password, stored **hashed** (bcrypt, 10 rounds) in
`MUSICBOX_ADMIN_PASSWORD`. On `POST /api/auth/login` the submitted password
is compared with `bcrypt.compareSync`; on success a **JWT** is signed
(HS256, 7-day expiry) with `MUSICBOX_JWT_SECRET` and returned. The JWT is
also set as an `httpOnly` cookie (`musicbox_token`) so the browser sends it
automatically; the frontend additionally keeps it in `localStorage` so the
API client can put it in the `Authorization: Bearer` header.

### What's protected vs. open

| Operation                                             | Auth required? |
| ----------------------------------------------------- | -------------- |
| Browse (songs, albums, artists, vocalists, playlists) | ❌ open        |
| Stream audio                                          | ❌ open        |
| Search                                                | ❌ open        |
| Artwork                                               | ❌ open        |
| **Upload a file**                                     | ✅             |
| **Import from YouTube**                               | ✅             |
| **Edit a song**                                       | ✅             |
| **Delete** (song/album/playlist)                      | ✅             |
| **Create / modify playlists**                         | ✅             |

This means: if you share your Hope's Musicbox URL with a friend, they can
**listen** to your whole library but **cannot** upload, edit, or delete
anything. That's the intended "personal radio" mode.

### Defense in depth

- **Rate limiting** on every `/api/*` route (300 req/min/IP in the live app;
  the Express port uses `express-rate-limit` with a tighter 100/15min on
  `/api/auth/login`).
- **httpOnly + SameSite=Lax cookie** — not readable by JavaScript, not sent
  on cross-site POSTs.
- **`secure` cookie** in production (HTTPS only).
- **Path-traversal guard** on the artwork endpoint (`path.basename` +
  reject `..`).
- **`Cross-Origin-Resource-Policy: cross-origin`** on stream responses so
  the `<audio>` element can fetch them even if you front the app with a
  different origin later.
- **No inbound router port-forwarding** — the production stack exposes
  itself to the internet via an **outbound** Cloudflare Tunnel, so your
  home IP is never exposed and there is no open port on your router.

---

## The frontend (Spotify-like UI)

A dark, responsive, single-page app with a **purple accent** (deliberately
distinct from Spotify's green).

### Layout

```
┌─────────────────────────────────────────────────────────┐
│ ┌────────┐  ┌─────────────────────────────────────────┐ │
│ │        │  │ Top bar (breadcrumb + login/admin pill) │ │
│ │ Side   │  ├─────────────────────────────────────────┤ │
│ │ bar    │  │                                         │ │
│ │        │  │  Scrollable main content                │ │
│ │ Home   │  │  (Home / Search / Library / Album /     │ │
│ │ Search │  │   Playlist / Artist / Vocalist views)   │ │
│ │ Library│  │                                         │ │
│ │ ─────  │  │                                         │ │
│ │ Play-  │  │                                         │ │
│ │ lists  │  │                                         │ │
│ │ ─────  │  │                                         │ │
│ │ Upload │  │                                         │ │
│ │ YouTube│  │                                         │ │
│ │ Login  │  │                                         │ │
│ └────────┘  └─────────────────────────────────────────┘ │
│ ┌─────────────────────────────────────────────────────┐ │
│ │ ▶ Now playing ──── ──────── progress ──── 🔊 ──── │ │ ← fixed bottom bar
│ └─────────────────────────────────────────────────────┘ │
└─────────────────────────────────────────────────────────┘
```

- **Sidebar** (left): brand, primary nav, your playlists (with create +
  upload + YouTube-import buttons), auth state. Collapses to a hamburger
  drawer on mobile (`< md`).
- **Main content**: changes per view. Always scrollable with a themed
  thin scrollbar.
- **Bottom bar** (fixed): now-playing artwork + title/artist, transport
  (shuffle / prev / play-pause / next / repeat), a scrubbable progress
  bar, and a volume slider. Also integrates with the OS **Media Session
  API** so hardware play/pause/next keys work.

### Views

| View         | What's there                                                                                                                                            |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Home**     | Greeting, stat pills (songs/albums/artists/vocalists/playlists), Top played, Top vocalists, Recently added albums, Your playlists, Recently added songs |
| **Search**   | One input, debounced, searches songs + albums + artists + vocalists simultaneously                                                                      |
| **Library**  | Tabs: Albums · Artists · Vocalists · Playlists · Songs. Songs tab has per-row edit/delete (admin)                                                       |
| **Album**    | Hero (cover, title, artist, year) + big play button + track table                                                                                       |
| **Playlist** | Hero + track list + "Add songs" picker (admin) + remove/delete                                                                                          |
| **Artist**   | Hero (circle) + their albums grid + songs list                                                                                                          |
| **Vocalist** | Hero + "Appears on" albums + every song they sing on                                                                                                    |

### Dialogs

- **UploadDialog** — drag-drop + metadata overrides + vocalists tag-input
- **YouTubeImportDialog** — URL + metadata + vocalists
- **SongEditDialog** — fix any song's tags + replace vocalist list
- **AddToPlaylistDialog** — add any song to a playlist (or create one inline)
- **LoginScreen** — admin password modal

---

## State management & uninterrupted playback

The frontend uses **Zustand** for all client state. Three stores:

- **`usePlayerStore`** (`src/store/playerStore.ts`) — the heart of the app.
  Holds `currentSong`, `queue`, `queueIndex`, `isPlaying`, `progress`,
  `duration`, `volume`, `repeat`, `shuffle`. Actions: `playSong`,
  `playQueue`, `togglePlay`, `next`, `prev`, `seek`, `setVolume`,
  `toggleMute`, `cycleRepeat`, `toggleShuffle`, `addToQueue`, etc.
- **`useUIStore`** (`src/store/uiStore.ts`) — the in-memory view router
  (since only `/` is exposed). Holds the current `View` + a history stack
  for the back button.
- **`useAuthStore`** — login state (loading / authenticated / unauthenticated).

### The audio-element trick

The single `<audio>` element is rendered by `AudioPlayer`, which lives at
the **top of the React tree** in `page.tsx` — above the view router. The
element itself is registered into a **module-level variable** in
`playerStore.ts` (not React state, to avoid re-renders), and all player
actions operate on it directly:

```
page.tsx
└─ <AudioPlayer>          ← <audio> lives here, never unmounts
   └─ <Sidebar /> + <main>{renderView(view)}</main> + <BottomBar />
```

When you navigate Home → Album → Playlist, the view components unmount and
remount, but `AudioPlayer` (and the `<audio>` element it owns) **stays
mounted**. So playback continues uninterrupted. The `BottomBar` reads from
the store, so the progress bar + now-playing info keep updating regardless
of which view is visible.

The store wires the audio element's `timeupdate`, `play`, `pause`,
`ended`, and `loadedmetadata` events back into itself, so the UI is always
in sync with the actual playback state. Seeking calls `el.currentTime = x`,
which triggers a new Range request from the `<audio>` element automatically.

---

## Project structure

```
hopes-musicbox/
├── prisma/
│   └── schema.prisma              # DB schema (Song/Artist/Album/Playlist/Vocalist + junctions)
├── src/
│   ├── app/
│   │   ├── api/                   # All REST endpoints (route handlers)
│   │   │   ├── auth/{login,me}/
│   │   │   ├── upload/
│   │   │   ├── import/youtube/
│   │   │   ├── songs/[id]/{,stream/}
│   │   │   ├── albums/[id]/
│   │   │   ├── artists/[id]/
│   │   │   ├── vocalists/[id]/
│   │   │   ├── playlists/[id]/{,songs/}
│   │   │   ├── artwork/[filename]/
│   │   │   ├── stats/
│   │   │   └── route.ts           # GET /api — service info
│   │   ├── globals.css            # Dark theme + purple accent + custom UI utilities
│   │   ├── layout.tsx             # Root layout (dark theme, fonts, toaster)
│   │   └── page.tsx               # App shell: sidebar + main + bottom bar + audio
│   ├── components/
│   │   ├── ui/                    # shadcn/ui primitives (already present)
│   │   └── musicbox/              # App components
│   │       ├── AudioPlayer.tsx    # Hidden <audio> bound to the store
│   │       ├── Sidebar.tsx, BottomBar.tsx
│   │       ├── SongRow.tsx, AlbumCard.tsx, PlaylistCard.tsx, ArtworkImage.tsx
│   │       ├── TagInput.tsx       # Chip-style multi-input (for vocalists)
│   │       ├── UploadDialog.tsx, YouTubeImportDialog.tsx, SongEditDialog.tsx
│   │       ├── AddToPlaylistDialog.tsx, LoginScreen.tsx
│   │       └── views/             # HomeView, SearchView, LibraryView, AlbumView,
│   │                              # PlaylistView, ArtistView, VocalistView, shared.tsx
│   ├── lib/
│   │   ├── types.ts               # Shared DTOs (SongDTO, ArtistDTO, VocalistDTO, …)
│   │   ├── db.ts                  # Prisma client singleton
│   │   ├── auth.ts                # bcrypt password check + JWT sign/verify
│   │   ├── storage.ts             # saveAudioFile / saveArtworkFile / resolve paths
│   │   ├── metadata.ts            # music-metadata wrapper (extract title/artist/album/duration/cover)
│   │   ├── createSong.ts          # Shared "ingest a buffer + create DB rows" pipeline
│   │   ├── vocalists.ts           # upsertVocalistsByName + syncSongVocalists
│   │   ├── ytdlp.ts               # yt-dlp child-process wrapper
│   │   ├── serialize.ts           # Prisma model -> DTO serializers
│   │   ├── utils.ts               # cn() class merge
│   │   └── api/
│   │       ├── client.ts          # Typed fetch wrapper (JWT, all endpoints)
│   │       └── artwork.ts         # artwork URL + gradient-fallback helpers
│   ├── store/
│   │   ├── playerStore.ts         # Zustand: the audio player + queue
│   │   ├── uiStore.ts             # Zustand: in-memory view router
│   │   ├── authStore.ts           # Zustand: login state
│   │   ├── addToPlaylistStore.ts  # Zustand: drives AddToPlaylistDialog
│   │   └── songEditStore.ts       # Zustand: drives SongEditDialog
│   └── middleware.ts              # Rate limiter on /api/*
├── scripts/
│   ├── seed-demo.ts               # Generate demo audio (ffmpeg) + art (AI) + seed DB
│   └── fix-artwork.ts             # Re-generate missing covers (rate-limit retry)
├── storage/                       # Local file storage (gitignored)
│   ├── audio/                     #   <uuid>.mp3 files
│   └── artwork/                   #   <uuid>.jpg files
├── deploy/                        # Production self-hosting reference stack
│   ├── docker-compose.yml         # db + backend + frontend + caddy + cloudflared
│   ├── Caddyfile                  # Reverse proxy + auto HTTPS
│   ├── .env.example, README.md
│   ├── turbo.json, package.json   # Turborepo monorepo root
│   ├── apps/
│   │   ├── api/                   # Express + Prisma + TypeScript backend (full port)
│   │   │   ├── Dockerfile, package.json, tsconfig.json
│   │   │   ├── prisma/schema.prisma   # PostgreSQL provider
│   │   │   └── src/index.ts       # ~1,300-line faithful Express port incl. Range streaming
│   │   └── frontend/              # React + Vite SPA
│   │       ├── Dockerfile, nginx.conf, vite.config.ts, tailwind.config.js, …
│   └── packages/
│       ├── shared/                # @hopes-musicbox/shared (types matching src/lib/types.ts)
│       └── typescript-config/     # Base tsconfig
├── worklog.md                     # Build log (every task, agent, decision)
└── README.md                      # ← you are here
```

---

## Running locally (the live Next.js app)

This is what runs in the preview sandbox and what you'd run on your laptop
to develop.

### Prerequisites

- Node.js 20+ and [Bun](https://bun.sh) (the repo uses Bun for installs/scripts)
- ffmpeg (for the demo seeder and YouTube import transcoding)
- `yt-dlp` on your `PATH` (only needed for the YouTube import feature)

### Steps

```bash
# 1. Install dependencies
bun install

# 2. Configure env (already set for the sandbox; for your own machine:)
cp .env .env.local
#   edit .env.local: set MUSICBOX_ADMIN_PASSWORD, MUSICBOX_JWT_SECRET,
#   MUSICBOX_AUDIO_DIR, MUSICBOX_ARTWORK_DIR, DATABASE_URL

# 3. Create the SQLite DB + generate the Prisma client
bun run db:push

# 4. (Optional) Seed demo data — generates 4 albums / 15 songs / 2 playlists
#    with AI cover art + ffmpeg-generated ambient audio + 4 demo vocalists
bun run scripts/seed-demo.ts

# 5. Start the dev server (port 3000)
bun run dev
```

Open the app via the **Preview Panel** (on the right). Click **Open in New
Tab** if you want a dedicated window. Log in with the password from
`MUSICBOX_ADMIN_PASSWORD` to upload / import / edit.

### Useful scripts

| Command                          | What it does                                       |
| -------------------------------- | -------------------------------------------------- |
| `bun run dev`                    | Start Next.js dev server on `:3000`                |
| `bun run lint`                   | ESLint (Next.js + React rules)                     |
| `bun run db:push`                | Push `schema.prisma` to the DB + regenerate client |
| `bun run db:generate`            | Regenerate Prisma client after schema changes      |
| `bun run scripts/seed-demo.ts`   | Generate + seed demo library                       |
| `bun run scripts/fix-artwork.ts` | Re-generate any missing cover art                  |

---

## Production self-hosting (the `deploy/` stack)

This is the architecture you specified for your home lab: Turborepo +
Express + PostgreSQL + React/Vite + Caddy + Cloudflare Tunnel, all in
Docker Compose.

### Prerequisites on your home lab server

- Docker + Docker Compose v2
- A domain you control (e.g. `hopes-musicbox.mydomain.com`)
- A Cloudflare account (free tier is fine) with:
  - The domain added to Cloudflare (nameservers or a CNAME)
  - A **Tunnel** created (Zero Trust → Networks → Tunnels → Create)
  - A **public hostname** routed through that tunnel to `http://caddy:80`
    (or `https://caddy:443` if you prefer)
  - The tunnel **token** copied
- `yt-dlp` is baked into the backend Docker image (see Dockerfile); you do
  **not** need it on the host.

### One-time setup

```bash
# 1. Create the data directories on the host
sudo mkdir -p /mnt/musicbox/{audio,artwork,db}
sudo chown -R 1000:1000 /mnt/musicbox   # match the container UID

# 2. Clone + configure
git clone <your-repo> hopes-musicbox && cd hopes-musicbox/deploy
cp .env.example .env
#   Edit .env:
#     POSTGRES_USER, POSTGRES_PASSWORD, POSTGRES_DB
#     MUSICBOX_ADMIN_PASSWORD    (a strong password — this is your login)
#     MUSICBOX_JWT_SECRET        (a long random string)
#     CF_TUNNEL_TOKEN            (from Cloudflare Zero Trust dashboard)

# 3. Build + launch everything
docker compose up -d --build

# 4. Run the DB migration (first time only)
docker compose exec backend bun run prisma:migrate   # or npm run prisma:migrate
```

Visit `https://hopes-musicbox.mydomain.com` (or whatever hostname you
configured in Cloudflare). Log in with `MUSICBOX_ADMIN_PASSWORD`. Start
uploading / importing.

### What the compose stack runs

| Service       | Image / build                   | Purpose                                | Exposed?                                |
| ------------- | ------------------------------- | -------------------------------------- | --------------------------------------- |
| `db`          | `postgres:15-alpine`            | PostgreSQL, data in `/mnt/musicbox/db` | ❌ internal only (no port 5432 on host) |
| `backend`     | builds `deploy/apps/api`        | Express API + streaming + yt-dlp       | ❌ internal (`:8080`)                   |
| `frontend`    | builds `deploy/apps/frontend`   | nginx-served React SPA                 | ❌ internal (`:80`)                     |
| `caddy`       | `caddy:alpine`                  | Reverse proxy + auto HTTPS             | ✅ `:80`, `:443` on the host LAN        |
| `cloudflared` | `cloudflare/cloudflared:latest` | Outbound tunnel to Cloudflare          | no ports (outbound only)                |

Traffic flow:

```
Internet → Cloudflare edge → Cloudflare Tunnel (outbound from your server)
         → caddy:443 → /api/* → backend:8080
                     → /*     → frontend:80
```

**No inbound ports are opened on your router.** The tunnel is an outbound
connection from `cloudflared` to Cloudflare's edge, so your home IP is
never exposed and there's nothing for an attacker to port-scan.

### Caddyfile

[`deploy/Caddyfile`](deploy/Caddyfile) reverse-proxies:

- `hopes-musicbox.mydomain.com/api/*` → `backend:8080` (with
  `flush_interval -1` so streaming headers are sent immediately)
- `hopes-musicbox.mydomain.com/*` → `frontend:80`

Caddy obtains and renews a Let's Encrypt cert automatically. If you prefer
a **Cloudflare Origin CA cert** (for Full-strict mode), uncomment the
`tls` line and mount your cert files (the compose file has a commented-out
volume for `./caddy-certs/`).

### Updating

```bash
cd hopes-musicbox
git pull
cd deploy
docker compose up -d --build          # rebuilds changed services
docker compose exec backend bun run prisma:migrate   # if schema changed
```

---

## Cloud deployment (Fly.io / Railway / VPS)

Don't have a home lab? The app ships with **two Docker-based cloud deployment
options**, both runnable on any cloud platform with persistent storage + Docker.

### Two architectures, your choice

**Option 1 — Next.js single container** (simplest, what's tested in this sandbox):
one Docker image with the whole app + SQLite + ffmpeg + yt-dlp. Best for free
tiers and fastest setup.

- Files: [`Dockerfile`](Dockerfile), [`fly.toml`](fly.toml),
  [`docker-compose.cloud.yml`](docker-compose.cloud.yml)

**Option 2 — Express + PostgreSQL stack** (the original spec from `deploy/`):
four containers (PostgreSQL + Express API + React/Vite SPA + Caddy). Matches
the architecture you originally requested; separate frontend/backend; Postgres
for robust storage.

- Files: [`deploy/docker-compose.express-cloud.yml`](deploy/docker-compose.express-cloud.yml),
  [`deploy/apps/api/`](deploy/apps/api/), [`deploy/apps/frontend/`](deploy/apps/frontend/)

> **Honesty note:** Option 1 is the implementation that's been verified
> working end-to-end in this environment. Option 2 is a faithful port but
> couldn't be runtime-tested here (no Docker in the sandbox). Both share the
> identical API contract + data model, so the frontend works with either.

### Platforms

| Platform         | Cost                     | Best option                           |
| ---------------- | ------------------------ | ------------------------------------- |
| **Fly.io**       | Free tier (~$2/mo after) | Option 1 (best fit)                   |
| **Oracle Cloud** | Free forever             | Either (full VPS, run docker compose) |
| **Railway**      | ~$5/mo                   | Option 1 (+ managed Postgres plugin)  |
| **Hetzner / DO** | €4-6/mo                  | Either (full VPS control)             |

### Quick start — Option 1 on Fly.io (free, 5 minutes)

```bash
fly launch --no-deploy
fly volumes create musicbox_data --size 1
fly secrets set MUSICBOX_ADMIN_PASSWORD="your-password"
fly secrets set MUSICBOX_JWT_SECRET="$(openssl rand -hex 32)"
fly deploy
fly open
```

### Quick start — Option 2 (Express stack) on a VPS

```bash
git clone <your-repo> hopes-musicbox && cd hopes-musicbox/deploy
cp .env.example .env && nano .env   # set passwords + DOMAIN
docker compose -f docker-compose.express-cloud.yml --env-file .env up -d --build
```

→ **Full step-by-step for both options + all platforms: [`deploy/cloud/README.md`](deploy/cloud/README.md)**

---

## Configuration reference (environment variables)

### Live Next.js app (`.env`)

| Variable                  | Default              | Purpose                                                       |
| ------------------------- | -------------------- | ------------------------------------------------------------- |
| `DATABASE_URL`            | `file:.../custom.db` | Prisma datasource URL (SQLite file path)                      |
| `MUSICBOX_ADMIN_PASSWORD` | —                    | The single admin password (compared as bcrypt hash)           |
| `MUSICBOX_JWT_SECRET`     | —                    | HS256 secret for signing JWTs                                 |
| `MUSICBOX_AUDIO_DIR`      | `./storage/audio`    | Where uploaded/imported audio files live                      |
| `MUSICBOX_ARTWORK_DIR`    | `./storage/artwork`  | Where cover-art images live                                   |
| `MUSICBOX_YT_DLP_BIN`     | `yt-dlp`             | Path to the yt-dlp binary (override if not on PATH)           |
| `MUSICBOX_YT_COOKIES`     | (empty)              | Path to a `cookies.txt` for yt-dlp (bot-detection workaround) |

### Production (`deploy/.env`)

| Variable                                            | Purpose                                             |
| --------------------------------------------------- | --------------------------------------------------- |
| `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` | PostgreSQL credentials                              |
| `MUSICBOX_ADMIN_PASSWORD`, `MUSICBOX_JWT_SECRET`    | Same as above                                       |
| `CF_TUNNEL_TOKEN`                                   | Cloudflare Tunnel token (from Zero Trust dashboard) |

The backend also reads `MUSICBOX_AUDIO_DIR=/app/audio`,
`MUSICBOX_ARTWORK_DIR=/app/artwork`, `DATABASE_URL=postgresql://...`,
`PORT=8080` — these are set by `docker-compose.yml`, you don't set them.

---

## Backing up & maintaining your library

Your entire library is three things:

1. **The database** — `/mnt/musicbox/db/` (PostgreSQL data dir) or
   `db/custom.db` (SQLite in the live app).
2. **Audio files** — `/mnt/musicbox/audio/` (or `storage/audio/`).
3. **Cover art** — `/mnt/musicbox/artwork/` (or `storage/artwork/`).

Back up all three together (the DB references filenames in the audio/artwork
dirs, so they must stay in sync). Example cron job on the host:

```bash
0 3 * * * tar czf /backup/musicbox-$(date +\%F).tar.gz \
              /mnt/musicbox/db /mnt/musicbox/audio /mnt/musicbox/artwork \
            && find /backup -name 'musicbox-*.tar.gz' -mtime +30 -delete
```

For a hot backup of PostgreSQL without stopping the container:

```bash
docker compose exec db pg_dump -U $POSTGRES_USER $POSTGRES_DB > backup.sql
```

---

## Adding a React Native mobile app later

The whole point of being API-first. Because every feature is a REST
endpoint under `/api/*`, a mobile app is just another client. Steps:

1. Point the mobile app at `https://hopes-musicbox.mydomain.com/api`.
2. On login, `POST /api/auth/login` with the password → store the JWT.
3. Send `Authorization: Bearer <token>` on upload/import/edit/delete.
4. For playback, use a `<Video>`/`<Audio>` component (e.g.
   `expo-av`/`react-native-track-player`) pointed at
   `https://.../api/songs/<id>/stream`. These components honor HTTP Range
   requests natively, so seeking works exactly as in the web app.
5. Reuse the DTO types from `deploy/packages/shared` (or copy
   `src/lib/types.ts`) for end-to-end type safety.

No backend changes needed.

---

## Troubleshooting

### "Sign in to confirm you're not a bot" on YouTube import

YouTube is challenging the download. This happens on datacenter IPs; on a
residential home IP it's rare. Fix:

1. Export a cookies.txt from a browser where you're logged into YouTube
   (use a browser extension like "Get cookies.txt").
2. Copy it onto the server (e.g. `/mnt/musicbox/yt-cookies.txt`).
3. Set `MUSICBOX_YT_COOKIES=/mnt/musicbox/yt-cookies.txt` and mount it
   read-only into the backend container (add a volume line in
   `docker-compose.yml`).
4. Restart the backend.

### Audio won't play / seek is broken

- Check the browser console — the `<audio>` element should be requesting
  `/api/songs/<id>/stream` with a `Range` header and getting `206`.
- Verify `MUSICBOX_AUDIO_DIR` points to where the files actually are.
- Confirm the audio file on disk isn't zero-length (the upload may have
  failed mid-write).

### Upload fails with "Unauthorized"

You're not logged in, or your JWT expired (7 days). Click **Admin login**
in the top bar and re-enter your password.

### Artwork doesn't show

- If only _some_ artwork is missing, it's likely a gradient placeholder
  (no cover art was extracted). Upload a file with embedded art, or edit
  the song and the album will inherit art on next upload.
- If _all_ artwork is broken, check `MUSICBOX_ARTWORK_DIR` and that the
  `/api/artwork/:filename` route can read files from it.

### Prisma "Cannot read properties of undefined (reading 'vocalist')"

You changed the schema but the dev server is holding a stale Prisma
client. Run `bun run db:generate` and restart `bun run dev`. (In
production, `docker compose up -d --build` rebuilds the client.)

### Port 3000 is already in use

The live app must use port 3000 (sandbox constraint). Kill whatever's
holding it: `lsof -i :3000` then kill the PID.

---

## Roadmap / known limits

These are deliberate non-goals for v1 but natural extensions:

- **User accounts / multi-user** — currently single-admin by design. Add a
  `User` model + per-user playlists if you ever want to share with friends
  who can each curate their own.
- **Transcoding / format normalization** — files are stored in their
  original format. If you mix FLAC and MP3, both stream fine, but a future
  "normalize to MP3 192k" option would save disk space.
- **Lyrics** — no lyrics display yet. The schema could gain a `Lyrics`
  model keyed by `songId`; an LRC parser + sync UI would be a nice add.
- **Gapless playback** — the web `<audio>` element doesn't do gapless
  natively. A Web Audio API implementation could preload the next track.
- **Mobile app** — the API is ready for it (see
  [Adding a mobile app](#adding-a-react-native-mobile-app-later)).
- **Last.fm scrobbling** — the `playCount` increment is already in place;
  hooking a scrobbler into the stream route's first-byte branch would be
  ~20 lines.

---

## License

Personal use. This is your musicbox — do what you like with it.

---

_Built with care. Play it loud._
