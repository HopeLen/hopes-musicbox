// ============================================================
// Hope's Musicbox — Express backend (production reference)
// ------------------------------------------------------------
// This is a faithful 1:1 port of the Next.js API routes in `/src/app/api/*`
// of this repo. Same Prisma schema, same DTO shapes, same endpoints, and
// — critically — the same fs.createReadStream-based byte-range streaming
// on /api/songs/:id/stream (HTTP 206 Partial Content, RFC 7233).
//
// Listen port: process.env.PORT or 8080.
// ============================================================

import express, { Request, Response, NextFunction } from "express";
import helmet from "helmet";
import cors from "cors";
import rateLimit from "express-rate-limit";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import multer from "multer";
import { parseBuffer } from "music-metadata";
import { PrismaClient } from "@prisma/client";
import { createReadStream } from "fs";
import { stat, mkdir, writeFile, unlink, readFile } from "fs/promises";
import path from "path";
import { randomUUID } from "crypto";
import type {
  Song,
  Artist,
  Album,
  Playlist,
  SongOnAlbum,
  SongOnPlaylist,
  Prisma,
} from "@prisma/client";
import type {
  SongDTO,
  ArtistDTO,
  AlbumDTO,
  PlaylistDTO,
  AlbumTrackDTO,
  PlaylistTrackDTO,
  AlbumWithSongsDTO,
  PlaylistWithSongsDTO,
  Paginated,
  LoginResponse,
  UploadResponse,
} from "@hopes-musicbox/shared";

// ------------------------------------------------------------
// Config
// ------------------------------------------------------------
const PORT = parseInt(process.env.PORT || "8080", 10);
const ADMIN_PASSWORD = process.env.MUSICBOX_ADMIN_PASSWORD || "admin";
const JWT_SECRET = process.env.MUSICBOX_JWT_SECRET || "dev-secret-change-me";
const TOKEN_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days
const AUDIO_DIR =
  process.env.MUSICBOX_AUDIO_DIR || path.join(process.cwd(), "audio");
const ARTWORK_DIR =
  process.env.MUSICBOX_ARTWORK_DIR || path.join(process.cwd(), "artwork");

// ------------------------------------------------------------
// Prisma
// ------------------------------------------------------------
const db = new PrismaClient({
  log:
    process.env.NODE_ENV === "production"
      ? ["error", "warn"]
      : ["query", "error", "warn"],
});

// ------------------------------------------------------------
// Auth helpers
// ------------------------------------------------------------
let cachedHash: string | null = null;
function getAdminHash(): string {
  if (cachedHash) return cachedHash;
  cachedHash = bcrypt.hashSync(ADMIN_PASSWORD, 10);
  return cachedHash;
}

interface AuthPayload {
  sub: "admin";
  iat: number;
  exp: number;
}

function verifyPassword(plain: string): boolean {
  try {
    return bcrypt.compareSync(plain, getAdminHash());
  } catch {
    return false;
  }
}

function signToken(): { token: string; expiresAt: number } {
  const exp = Math.floor(Date.now() / 1000) + TOKEN_TTL_SECONDS;
  const token = jwt.sign({ sub: "admin" }, JWT_SECRET, {
    expiresIn: TOKEN_TTL_SECONDS,
  });
  return { token, expiresAt: exp };
}

function verifyToken(token: string): AuthPayload | null {
  try {
    const payload = jwt.verify(token, JWT_SECRET) as AuthPayload;
    if (payload.sub !== "admin") return null;
    return payload;
  } catch {
    return null;
  }
}

/** Extract & verify the bearer token from an Express request. */
function isAuthorized(req: Request): boolean {
  const header = req.headers["authorization"] || "";
  const match = header.match(/^Bearer\s+(.+)$/i);
  if (!match) return false;
  return verifyToken(match[1]) !== null;
}

/** Read the token from either Authorization header or the musicbox_token cookie. */
function isAuthorizedFlex(req: Request): boolean {
  if (isAuthorized(req)) return true;
  const cookie = (req.headers["cookie"] || "")
    .split(";")
    .map((c) => c.trim())
    .find((c) => c.startsWith("musicbox_token="));
  if (cookie) {
    const value = cookie.slice("musicbox_token=".length);
    if (value && verifyToken(value)) return true;
  }
  return false;
}

/** Express middleware — 401 if not authenticated. */
function requireAuth(req: Request, res: Response, next: NextFunction) {
  if (!isAuthorizedFlex(req)) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  next();
}

// ------------------------------------------------------------
// Storage helpers
// ------------------------------------------------------------
async function ensureStorageDirs() {
  await mkdir(AUDIO_DIR, { recursive: true });
  await mkdir(ARTWORK_DIR, { recursive: true });
}

async function saveAudioFile(
  buffer: Buffer,
  ext: string,
): Promise<{ relativePath: string; filename: string }> {
  await ensureStorageDirs();
  const safeExt = ext.startsWith(".") ? ext : `.${ext}`;
  const filename = `${randomUUID()}${safeExt}`;
  const fullPath = path.join(AUDIO_DIR, filename);
  await writeFile(fullPath, buffer);
  return { relativePath: filename, filename };
}

async function saveArtworkFile(
  buffer: Buffer,
  ext: string,
): Promise<{ relativePath: string; filename: string }> {
  await ensureStorageDirs();
  const safeExt = ext.startsWith(".") ? ext : `.${ext}`;
  const filename = `${randomUUID()}${safeExt}`;
  const fullPath = path.join(ARTWORK_DIR, filename);
  await writeFile(fullPath, buffer);
  return { relativePath: filename, filename };
}

function resolveAudioPath(relativePath: string): string {
  return path.join(AUDIO_DIR, relativePath);
}

function resolveArtworkPath(relativePath: string): string {
  return path.join(ARTWORK_DIR, relativePath);
}

async function deleteAudioFile(relativePath: string): Promise<void> {
  try {
    await unlink(resolveAudioPath(relativePath));
  } catch {
    /* ignore */
  }
}

function extFromNameOrMime(
  filename?: string | null,
  mime?: string | null,
): string {
  if (filename && path.extname(filename))
    return path.extname(filename).toLowerCase();
  if (mime) {
    const map: Record<string, string> = {
      "audio/mpeg": ".mp3",
      "audio/mp3": ".mp3",
      "audio/wav": ".wav",
      "audio/x-wav": ".wav",
      "audio/wave": ".wav",
      "audio/ogg": ".ogg",
      "audio/flac": ".flac",
      "audio/x-flac": ".flac",
      "audio/aac": ".aac",
      "audio/mp4": ".m4a",
      "audio/x-m4a": ".m4a",
      "audio/webm": ".weba",
    };
    if (map[mime]) return map[mime];
  }
  return ".mp3";
}

function mimeFromExt(filename: string): string {
  const ext = path.extname(filename).toLowerCase();
  const map: Record<string, string> = {
    ".mp3": "audio/mpeg",
    ".wav": "audio/wav",
    ".ogg": "audio/ogg",
    ".flac": "audio/flac",
    ".aac": "audio/aac",
    ".m4a": "audio/mp4",
    ".weba": "audio/webm",
  };
  return map[ext] || "audio/mpeg";
}

// ------------------------------------------------------------
// Metadata extraction (music-metadata)
// ------------------------------------------------------------
interface ExtractedMetadata {
  title: string | null;
  artist: string | null;
  album: string | null;
  albumArtist: string | null;
  year: number | null;
  trackNumber: number | null;
  duration: number | null; // seconds (integer)
  cover: {
    data: Buffer;
    format: string; // e.g. image/jpeg
  } | null;
}

async function extractMetadata(
  buffer: Buffer,
  mimeType?: string,
): Promise<ExtractedMetadata> {
  const result: ExtractedMetadata = {
    title: null,
    artist: null,
    album: null,
    albumArtist: null,
    year: null,
    trackNumber: null,
    duration: null,
    cover: null,
  };

  try {
    let metadata;
    try {
      metadata = await parseBuffer(buffer, mimeType ? { mimeType } : undefined);
    } catch {
      // Retry without the mime hint — music-metadata can often sniff the format.
      metadata = await parseBuffer(buffer);
    }

    const c = metadata.common;
    result.title = c.title || null;
    result.artist = c.artist || null;
    result.album = c.album || null;
    result.albumArtist = c.albumartist || null;
    result.year = c.year ?? null;
    result.trackNumber = c.track?.no ?? null;

    if (metadata.format.duration) {
      result.duration = Math.round(metadata.format.duration);
    }

    const picture = c.picture?.[0];
    if (picture && picture.data && picture.format) {
      result.cover = {
        data: Buffer.isBuffer(picture.data)
          ? picture.data
          : Buffer.from(picture.data as Uint8Array),
        format: picture.format,
      };
    }
  } catch {
    // Swallow — return the empty result so callers can fall back to filename.
  }

  return result;
}

function titleFromFilename(filename: string): string {
  const base = filename.replace(/^.*[\\/]/, "");
  const noExt = base.replace(/\.[^/.]+$/, "");
  return noExt
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function extFromCoverFormat(format: string): string {
  if (format.includes("png")) return ".png";
  if (format.includes("webp")) return ".webp";
  return ".jpg";
}

// ------------------------------------------------------------
// Serializers (Prisma -> DTO)
// ------------------------------------------------------------
function serializeArtist(
  a: Artist,
  counts?: { songCount?: number; albumCount?: number },
): ArtistDTO {
  return {
    id: a.id,
    name: a.name,
    imageUrl: a.imageUrl ?? null,
    songCount: counts?.songCount,
    albumCount: counts?.albumCount,
  };
}

function serializeAlbum(
  a: Album & { artist?: Artist | null; songs?: SongOnAlbum[] },
  counts?: { songCount?: number },
): AlbumDTO {
  return {
    id: a.id,
    title: a.title,
    releaseYear: a.releaseYear ?? null,
    imageUrl: a.imageUrl ?? null,
    artistId: a.artistId ?? null,
    artist: a.artist ? serializeArtist(a.artist) : null,
    songCount: counts?.songCount ?? a.songs?.length,
  };
}

function serializeSong(
  s: Song & {
    artist?: Artist | null;
    albums?: (SongOnAlbum & { album: Album })[];
  },
): SongDTO {
  return {
    id: s.id,
    title: s.title,
    duration: s.duration,
    audioUrl: s.audioUrl,
    mimeType: s.mimeType,
    playCount: s.playCount,
    createdAt: s.createdAt.toISOString(),
    artistId: s.artistId ?? null,
    artist: s.artist ? serializeArtist(s.artist) : null,
    album:
      s.albums && s.albums.length > 0
        ? serializeAlbum(s.albums[0].album)
        : null,
  };
}

function serializePlaylist(
  p: Playlist,
  counts?: { songCount?: number },
): PlaylistDTO {
  return {
    id: p.id,
    name: p.name,
    description: p.description ?? null,
    imageUrl: p.imageUrl ?? null,
    songCount: counts?.songCount,
    createdAt: p.createdAt.toISOString(),
  };
}

function serializeAlbumWithSongs(
  a: Album & {
    artist?: Artist | null;
    songs: (SongOnAlbum & { song: Song & { artist?: Artist | null } })[];
  },
): AlbumWithSongsDTO {
  const tracks: AlbumTrackDTO[] = a.songs
    .map((soa) => ({
      song: serializeSong({
        ...soa.song,
        artist: soa.song.artist ?? null,
        albums: [],
      }),
      trackNumber: soa.trackNumber,
    }))
    .sort((x, y) => x.trackNumber - y.trackNumber);
  return {
    ...serializeAlbum(a, { songCount: tracks.length }),
    songs: tracks,
  };
}

function serializePlaylistWithSongs(
  p: Playlist & {
    songs: (SongOnPlaylist & { song: Song & { artist?: Artist | null } })[];
  },
): PlaylistWithSongsDTO {
  const tracks: PlaylistTrackDTO[] = p.songs
    .map((sop) => ({
      song: serializeSong({
        ...sop.song,
        artist: sop.song.artist ?? null,
        albums: [],
      }),
      order: sop.order,
    }))
    .sort((x, y) => x.order - y.order);
  return {
    ...serializePlaylist(p, { songCount: tracks.length }),
    songs: tracks,
  };
}

// Common Prisma include for songs with their artist + first album.
const songInclude = {
  artist: true,
  albums: { include: { album: true }, take: 1 },
} satisfies Prisma.SongInclude;

const albumWithSongsInclude = {
  artist: true,
  songs: {
    include: { song: { include: { artist: true } } },
    orderBy: { trackNumber: "asc" as const },
  },
} satisfies Prisma.AlbumInclude;

const playlistWithSongsInclude = {
  songs: {
    include: { song: { include: { artist: true } } },
    orderBy: { order: "asc" as const },
  },
} satisfies Prisma.PlaylistInclude;

// ------------------------------------------------------------
// Express app
// ------------------------------------------------------------
const app = express();

// Security headers. NOTE: helmet sets a restrictive Cross-Origin-Resource-Policy
// by default (`same-origin`) which would block audio streaming from a different
// origin. We override it to `cross-origin` so the audio element can fetch
// /api/songs/:id/stream.
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: "cross-origin" },
    contentSecurityPolicy: false, // the SPA is served by a different container
  }),
);

app.use(cors({ origin: true, credentials: true }));

// General rate limit: 600 req / 15 min per IP across all routes.
const generalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 600,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many requests, please slow down." },
});
app.use("/api", generalLimiter);

// Stricter limit on the login endpoint: 100 req / 15 min per IP.
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many login attempts, please try again later." },
});

// JSON body parser (size cap matches Next.js default; uploads go through multer).
app.use(express.json({ limit: "1mb" }));

// Multer: keep uploads in memory so music-metadata can parse tags from the
// buffer before we persist the file. Audio files can be large; the limit is
// generous but should match the largest reasonable single-file upload.
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 200 * 1024 * 1024 }, // 200 MB
});

// ------------------------------------------------------------
// Routes
// ------------------------------------------------------------

// GET /api — service info
app.get("/api", (_req, res) => {
  res.json({
    name: "Hope's Musicbox API",
    version: "1.0.0",
    endpoints: [
      "POST /api/auth/login",
      "GET  /api/auth/me",
      "POST /api/upload",
      "GET  /api/songs",
      "GET  /api/songs/:id",
      "GET  /api/songs/:id/stream",
      "DELETE /api/songs/:id",
      "GET/POST /api/albums",
      "GET/DELETE /api/albums/:id",
      "GET /api/artists",
      "GET /api/artists/:id",
      "GET/POST /api/playlists",
      "GET/PATCH/DELETE /api/playlists/:id",
      "POST/DELETE/PUT /api/playlists/:id/songs",
      "GET /api/artwork/:filename",
      "GET /api/stats",
    ],
  });
});

// ---------- Auth ----------
// POST /api/auth/login  { password }
app.post("/api/auth/login", loginLimiter, async (req, res) => {
  const body: { password?: string } = req.body || {};
  const password = (body.password || "").trim();
  if (!password) {
    res.status(400).json({ error: "Password is required" });
    return;
  }

  if (!verifyPassword(password)) {
    // Slight delay to blunt brute-force attempts (paired with the rate limiter).
    await new Promise((r) => setTimeout(r, 400));
    res.status(401).json({ error: "Invalid password" });
    return;
  }

  const { token, expiresAt } = signToken();
  res.cookie?.("musicbox_token", token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: Math.floor(expiresAt - Date.now() / 1000),
  });
  res.json({ token, expiresAt } satisfies LoginResponse);
});

// GET /api/auth/me
app.get("/api/auth/me", (req, res) => {
  res.json({ authenticated: isAuthorizedFlex(req) });
});

// ---------- Upload ----------
// POST /api/upload  (multipart/form-data)
//   file:        the audio file (required)
//   title:       optional override (falls back to ID3 title, then filename)
//   artist:      optional override
//   album:       optional override
//   albumArtist: optional
//   releaseYear: optional
//   trackNumber: optional
app.post(
  "/api/upload",
  requireAuth,
  upload.single("file"),
  async (req, res) => {
    await ensureStorageDirs();

    const file = req.file;
    if (!file) {
      res.status(400).json({ error: 'Audio file is required (field "file")' });
      return;
    }

    const buffer = file.buffer;
    const ext = extFromNameOrMime(
      file.originalname,
      file.mimetype || undefined,
    );
    const metadata = await extractMetadata(buffer, file.mimetype || undefined);

    // Explicit form fields override ID3 tags override filename fallback.
    const explicitTitle =
      (typeof req.body.title === "string" ? req.body.title.trim() : "") || null;
    const explicitArtist =
      (typeof req.body.artist === "string" ? req.body.artist.trim() : "") ||
      null;
    const explicitAlbum =
      (typeof req.body.album === "string" ? req.body.album.trim() : "") || null;
    const explicitAlbumArtist =
      (typeof req.body.albumArtist === "string"
        ? req.body.albumArtist.trim()
        : "") || null;
    const explicitYearRaw =
      (typeof req.body.releaseYear === "string"
        ? req.body.releaseYear.trim()
        : "") || null;
    const explicitTrackRaw =
      (typeof req.body.trackNumber === "string"
        ? req.body.trackNumber.trim()
        : "") || null;

    const title =
      explicitTitle || metadata.title || titleFromFilename(file.originalname);
    const artistName =
      explicitArtist ||
      metadata.artist ||
      metadata.albumArtist ||
      "Unknown Artist";
    const albumName = explicitAlbum || metadata.album || null;
    const albumArtistName =
      explicitAlbumArtist || metadata.albumArtist || artistName;
    const year =
      explicitYearRaw && /^\d{4}$/.test(explicitYearRaw)
        ? parseInt(explicitYearRaw, 10)
        : (metadata.year ?? null);
    const trackNumber =
      explicitTrackRaw && /^\d+$/.test(explicitTrackRaw)
        ? parseInt(explicitTrackRaw, 10)
        : (metadata.trackNumber ?? 1);
    const duration = metadata.duration ?? 0;

    // Persist the audio file.
    const audioSave = await saveAudioFile(buffer, ext);

    // Persist cover art if present.
    let artworkRelPath: string | null = null;
    if (metadata.cover) {
      const artExt = extFromCoverFormat(metadata.cover.format);
      const artSave = await saveArtworkFile(metadata.cover.data, artExt);
      artworkRelPath = artSave.relativePath;
    }

    // Transaction: upsert artist/album, create song + SongOnAlbum.
    const result = await db.$transaction(async (tx) => {
      const artist = await tx.artist.upsert({
        where: { name: artistName },
        update: {},
        create: {
          name: artistName,
          imageUrl: artworkRelPath, // default album art as artist image
        },
      });

      let albumId: string | null = null;
      let albumRecord = null;
      if (albumName) {
        const albumArtist = await tx.artist.upsert({
          where: { name: albumArtistName },
          update: {},
          create: { name: albumArtistName, imageUrl: artworkRelPath },
        });
        albumRecord = await tx.album.create({
          data: {
            title: albumName,
            releaseYear: year,
            imageUrl: artworkRelPath,
            artistId: albumArtist.id,
          },
        });
        albumId = albumRecord.id;
      }

      const song = await tx.song.create({
        data: {
          title,
          duration,
          audioUrl: audioSave.relativePath,
          mimeType: file.mimetype || "audio/mpeg",
          artistId: artist.id,
        },
        include: {
          artist: true,
          albums: { include: { album: true }, take: 1 },
        },
      });

      if (albumId) {
        await tx.songOnAlbum.create({
          data: {
            songId: song.id,
            albumId,
            trackNumber,
          },
        });
      }

      return { song, artist, album: albumRecord };
    });

    const songDto = serializeSong({
      ...result.song,
      artist: result.song.artist ?? null,
      albums: result.song.albums ?? [],
    });

    res.status(201).json({
      song: songDto,
      artist: result.artist
        ? {
            id: result.artist.id,
            name: result.artist.name,
            imageUrl: result.artist.imageUrl ?? null,
          }
        : undefined,
      album: result.album
        ? {
            id: result.album.id,
            title: result.album.title,
            releaseYear: result.album.releaseYear ?? null,
            imageUrl: result.album.imageUrl ?? null,
            artistId: result.album.artistId ?? null,
          }
        : undefined,
    } satisfies UploadResponse);
  },
);

// ---------- Songs ----------
// GET /api/songs  ?q &page &pageSize &artistId &albumId
app.get("/api/songs", async (req, res) => {
  const q = (typeof req.query.q === "string" ? req.query.q.trim() : "") || "";
  const page = Math.max(
    1,
    parseInt((req.query.page as string) || "1", 10) || 1,
  );
  const pageSize = Math.min(
    200,
    Math.max(1, parseInt((req.query.pageSize as string) || "50", 10) || 50),
  );
  const artistId =
    typeof req.query.artistId === "string" ? req.query.artistId : undefined;
  const albumId =
    typeof req.query.albumId === "string" ? req.query.albumId : undefined;

  const where: Prisma.SongWhereInput = {};
  if (q) {
    where.OR = [
      { title: { contains: q } },
      { artist: { name: { contains: q } } },
      { albums: { some: { album: { title: { contains: q } } } } },
    ];
  }
  if (artistId) where.artistId = artistId;
  if (albumId) where.albums = { some: { albumId } };

  const [total, songs] = await Promise.all([
    db.song.count({ where }),
    db.song.findMany({
      where,
      include: songInclude,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
  ]);

  const items: SongDTO[] = songs.map((s) =>
    serializeSong({ ...s, artist: s.artist ?? null, albums: s.albums ?? [] }),
  );

  res.json({
    items,
    total,
    page,
    pageSize,
    hasMore: page * pageSize < total,
  } satisfies Paginated<SongDTO>);
});

// GET /api/songs/:id
app.get("/api/songs/:id", async (req, res) => {
  const { id } = req.params;
  const song = await db.song.findUnique({
    where: { id },
    include: songInclude,
  });
  if (!song) {
    res.status(404).json({ error: "Not found" });
    return;
  }
  res.json(
    serializeSong({
      ...song,
      artist: song.artist ?? null,
      albums: song.albums ?? [],
    }),
  );
});

// GET /api/songs/:id/stream
//
// THE CRITICAL FEATURE — HTTP Range-request audio streaming (RFC 7233).
//
// Supports seeking/scrubbing by honoring the `Range: bytes=start-end` header and
// replying with `206 Partial Content` + `Content-Range`/`Accept-Ranges` headers.
// The file is streamed with fs.createReadStream({ start, end }) — it is NEVER
// loaded fully into memory (res.sendFile / Buffer concat are explicitly avoided).
//
// The HTML5 <audio> element drives this automatically: on seek it issues a new
// request with an updated Range header.
app.get("/api/songs/:id/stream", async (req, res) => {
  const { id } = req.params;

  const song = await db.song.findUnique({ where: { id } });
  if (!song) {
    res.status(404).json({ error: "Song not found" });
    return;
  }

  const filePath = resolveAudioPath(song.audioUrl);

  let stats;
  try {
    stats = await stat(filePath);
  } catch {
    res.status(404).json({ error: "Audio file missing on disk" });
    return;
  }

  const fileSize = stats.size;
  const contentType = song.mimeType || mimeFromExt(song.audioUrl);

  // Parse the Range header. Format: "bytes=start-end" (end optional).
  // Node's IncomingHttpHeaders can in theory return string[] for some headers;
  // coerce to a single string for safety.
  const rangeHeaderRaw = req.headers["range"];
  const rangeHeader = Array.isArray(rangeHeaderRaw)
    ? rangeHeaderRaw[0]
    : rangeHeaderRaw;

  // Bump play count on the first (byte 0) request only — a seek produces many
  // partial requests and shouldn't each count as a play.
  const isInitialPlay =
    !rangeHeader ||
    (typeof rangeHeader === "string" &&
      /^bytes=0-?$/i.test(rangeHeader.trim()));
  if (isInitialPlay) {
    db.song
      .update({ where: { id }, data: { playCount: { increment: 1 } } })
      .catch(() => {});
  }

  // ----- No Range header: return the whole file as 200 (rare path) -----
  if (!rangeHeader) {
    res.status(200);
    res.setHeader("Content-Type", contentType);
    res.setHeader("Accept-Ranges", "bytes");
    res.setHeader("Content-Length", String(fileSize));
    res.setHeader("Cache-Control", "public, max-age=3600");
    res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
    createReadStream(filePath).pipe(res);
    return;
  }

  // ----- Parse Range: bytes=start-end -----
  const match = rangeHeader.match(/bytes=(\d*)-(\d*)/);
  if (!match) {
    res.status(416);
    res.setHeader("Content-Range", `bytes */${fileSize}`);
    res.send("Invalid Range header");
    return;
  }

  const startStr = match[1];
  const endStr = match[2];

  let start: number;
  let end: number;

  if (startStr === "" && endStr === "") {
    // "bytes=-" — invalid
    res.status(416);
    res.setHeader("Content-Range", `bytes */${fileSize}`);
    res.send("Invalid Range header");
    return;
  }

  if (startStr === "") {
    // Suffix range: "bytes=-N" -> last N bytes
    const suffix = parseInt(endStr, 10);
    if (Number.isNaN(suffix) || suffix <= 0) {
      res.status(416);
      res.setHeader("Content-Range", `bytes */${fileSize}`);
      res.send("Invalid Range header");
      return;
    }
    start = Math.max(0, fileSize - suffix);
    end = fileSize - 1;
  } else {
    start = parseInt(startStr, 10);
    end = endStr === "" ? fileSize - 1 : parseInt(endStr, 10);
    if (Number.isNaN(start) || Number.isNaN(end)) {
      res.status(416);
      res.setHeader("Content-Range", `bytes */${fileSize}`);
      res.send("Invalid Range header");
      return;
    }
    if (start >= fileSize) {
      // Start position beyond the file — 416 Range Not Satisfiable.
      res.status(416);
      res.setHeader("Content-Range", `bytes */${fileSize}`);
      res.send("Range Not Satisfiable");
      return;
    }
    if (end >= fileSize) end = fileSize - 1;
    if (end < start) end = start;
  }

  const chunkSize = end - start + 1;

  // Stream ONLY the requested byte slice — fs.createReadStream with bounds.
  // This is what makes seeking cheap: the OS reads just the needed bytes.
  res.status(206);
  res.setHeader("Content-Range", `bytes ${start}-${end}/${fileSize}`);
  res.setHeader("Accept-Ranges", "bytes");
  res.setHeader("Content-Length", String(chunkSize));
  res.setHeader("Content-Type", contentType);
  res.setHeader("Cache-Control", "public, max-age=3600");
  res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");

  createReadStream(filePath, { start, end }).pipe(res);
});

// DELETE /api/songs/:id  (protected) + remove file from disk
app.delete("/api/songs/:id", requireAuth, async (req, res) => {
  const { id } = req.params;
  const song = await db.song.findUnique({ where: { id } });
  if (!song) {
    res.status(404).json({ error: "Not found" });
    return;
  }

  // Cascade deletes handle junction rows; we just remove the audio file.
  await db.song.delete({ where: { id } });
  await deleteAudioFile(song.audioUrl);
  res.json({ ok: true });
});

// ---------- Albums ----------
// GET /api/albums  ?q &artistId
app.get("/api/albums", async (req, res) => {
  const q = (typeof req.query.q === "string" ? req.query.q.trim() : "") || "";
  const artistId =
    typeof req.query.artistId === "string" ? req.query.artistId : undefined;

  const where: Prisma.AlbumWhereInput = {};
  if (q) where.title = { contains: q };
  if (artistId) where.artistId = artistId;

  const albums = await db.album.findMany({
    where,
    include: { artist: true, songs: true },
    orderBy: [{ releaseYear: "desc" }, { title: "asc" }],
  });

  const items: AlbumDTO[] = albums.map((a) =>
    serializeAlbum({ ...a, artist: a.artist ?? null, songs: a.songs ?? [] }),
  );
  res.json({ items });
});

// POST /api/albums  (protected)
app.post("/api/albums", requireAuth, async (req, res) => {
  const body: {
    title?: string;
    releaseYear?: number;
    imageUrl?: string;
    artistId?: string;
    artistName?: string;
  } = req.body || {};
  if (!body.title?.trim()) {
    res.status(400).json({ error: "title is required" });
    return;
  }

  let artistId = body.artistId ?? null;
  if (!artistId && body.artistName?.trim()) {
    const artist = await db.artist.upsert({
      where: { name: body.artistName.trim() },
      update: {},
      create: { name: body.artistName.trim() },
    });
    artistId = artist.id;
  }

  const album = await db.album.create({
    data: {
      title: body.title.trim(),
      releaseYear: body.releaseYear ?? null,
      imageUrl: body.imageUrl ?? null,
      artistId,
    },
    include: { artist: true, songs: true },
  });
  res
    .status(201)
    .json(
      serializeAlbum({
        ...album,
        artist: album.artist ?? null,
        songs: album.songs ?? [],
      }),
    );
});

// GET /api/albums/:id
app.get("/api/albums/:id", async (req, res) => {
  const { id } = req.params;
  const album = await db.album.findUnique({
    where: { id },
    include: albumWithSongsInclude,
  });
  if (!album) {
    res.status(404).json({ error: "Not found" });
    return;
  }
  res.json(serializeAlbumWithSongs(album));
});

// DELETE /api/albums/:id  (protected)
app.delete("/api/albums/:id", requireAuth, async (req, res) => {
  const { id } = req.params;
  await db.album.delete({ where: { id } });
  res.json({ ok: true });
});

// ---------- Artists ----------
// GET /api/artists  ?q
app.get("/api/artists", async (req, res) => {
  const q = (typeof req.query.q === "string" ? req.query.q.trim() : "") || "";

  const artists = await db.artist.findMany({
    where: q ? { name: { contains: q } } : undefined,
    orderBy: { name: "asc" },
  });

  // Attach counts in a single pass.
  const ids = artists.map((a) => a.id);
  const [songCounts, albumCounts] = await Promise.all([
    db.song.groupBy({
      by: ["artistId"],
      where: { artistId: { in: ids } },
      _count: { _all: true },
    }),
    db.album.groupBy({
      by: ["artistId"],
      where: { artistId: { in: ids } },
      _count: { _all: true },
    }),
  ]);
  const songMap = new Map(songCounts.map((s) => [s.artistId, s._count._all]));
  const albumMap = new Map(albumCounts.map((s) => [s.artistId, s._count._all]));

  const items: ArtistDTO[] = artists.map((a) =>
    serializeArtist(a, {
      songCount: songMap.get(a.id) ?? 0,
      albumCount: albumMap.get(a.id) ?? 0,
    }),
  );
  res.json({ items });
});

// GET /api/artists/:id
app.get("/api/artists/:id", async (req, res) => {
  const { id } = req.params;
  const artist = await db.artist.findUnique({
    where: { id },
    include: {
      albums: { include: { songs: true }, orderBy: { releaseYear: "desc" } },
      songs: {
        include: { albums: { include: { album: true }, take: 1 } },
        orderBy: { title: "asc" },
      },
    },
  });
  if (!artist) {
    res.status(404).json({ error: "Not found" });
    return;
  }

  res.json({
    ...serializeArtist(artist, {
      songCount: artist.songs.length,
      albumCount: artist.albums.length,
    }),
    albums: artist.albums.map((a) =>
      serializeAlbum({ ...a, artist, songs: a.songs ?? [] }),
    ),
    songs: artist.songs.map((s) =>
      serializeSong({ ...s, artist, albums: s.albums ?? [] }),
    ),
  });
});

// ---------- Playlists ----------
// GET /api/playlists  ?q
app.get("/api/playlists", async (req, res) => {
  const q = (typeof req.query.q === "string" ? req.query.q.trim() : "") || "";

  const playlists = await db.playlist.findMany({
    where: q ? { name: { contains: q } } : undefined,
    include: { songs: true },
    orderBy: { createdAt: "desc" },
  });

  const items: PlaylistDTO[] = playlists.map((p) =>
    serializePlaylist(p, { songCount: p.songs.length }),
  );
  res.json({ items });
});

// POST /api/playlists  (protected)
app.post("/api/playlists", requireAuth, async (req, res) => {
  const body: { name?: string; description?: string; imageUrl?: string } =
    req.body || {};
  if (!body.name?.trim()) {
    res.status(400).json({ error: "name is required" });
    return;
  }

  const playlist = await db.playlist.create({
    data: {
      name: body.name.trim(),
      description: body.description?.trim() || null,
      imageUrl: body.imageUrl ?? null,
    },
    include: { songs: true },
  });
  res.status(201).json(serializePlaylist(playlist, { songCount: 0 }));
});

// GET /api/playlists/:id
app.get("/api/playlists/:id", async (req, res) => {
  const { id } = req.params;
  const playlist = await db.playlist.findUnique({
    where: { id },
    include: playlistWithSongsInclude,
  });
  if (!playlist) {
    res.status(404).json({ error: "Not found" });
    return;
  }
  res.json(serializePlaylistWithSongs(playlist));
});

// PATCH /api/playlists/:id  (protected)
app.patch("/api/playlists/:id", requireAuth, async (req, res) => {
  const { id } = req.params;
  const body: { name?: string; description?: string; imageUrl?: string } =
    req.body || {};

  const data: Record<string, unknown> = {};
  if (typeof body.name === "string") data.name = body.name.trim();
  if (typeof body.description === "string")
    data.description = body.description.trim() || null;
  if (typeof body.imageUrl === "string") data.imageUrl = body.imageUrl || null;

  const playlist = await db.playlist.update({
    where: { id },
    data,
    include: playlistWithSongsInclude,
  });
  res.json(serializePlaylistWithSongs(playlist));
});

// DELETE /api/playlists/:id  (protected)
app.delete("/api/playlists/:id", requireAuth, async (req, res) => {
  const { id } = req.params;
  await db.playlist.delete({ where: { id } });
  res.json({ ok: true });
});

// POST /api/playlists/:id/songs  (protected)  { songId, order? }
app.post("/api/playlists/:id/songs", requireAuth, async (req, res) => {
  const { id } = req.params;
  const body: { songId?: string; order?: number } = req.body || {};
  if (!body.songId) {
    res.status(400).json({ error: "songId is required" });
    return;
  }

  const [playlist, song] = await Promise.all([
    db.playlist.findUnique({ where: { id }, include: { songs: true } }),
    db.song.findUnique({ where: { id: body.songId } }),
  ]);
  if (!playlist) {
    res.status(404).json({ error: "Playlist not found" });
    return;
  }
  if (!song) {
    res.status(404).json({ error: "Song not found" });
    return;
  }

  // Append to end if no explicit order given.
  const nextOrder =
    body.order ??
    (playlist.songs.length > 0
      ? Math.max(...playlist.songs.map((s) => s.order)) + 1
      : 0);

  await db.songOnPlaylist.upsert({
    where: { songId_playlistId: { songId: song.id, playlistId: id } },
    update: { order: nextOrder },
    create: { songId: song.id, playlistId: id, order: nextOrder },
  });

  const refreshed = await db.playlist.findUnique({
    where: { id },
    include: playlistWithSongsInclude,
  });
  res
    .status(201)
    .json(refreshed ? serializePlaylistWithSongs(refreshed) : null);
});

// DELETE /api/playlists/:id/songs?songId=  (protected)
app.delete("/api/playlists/:id/songs", requireAuth, async (req, res) => {
  const { id } = req.params;
  const songId =
    typeof req.query.songId === "string" ? req.query.songId : undefined;
  if (!songId) {
    res.status(400).json({ error: "songId query param is required" });
    return;
  }

  await db.songOnPlaylist.delete({
    where: { songId_playlistId: { songId, playlistId: id } },
  });

  const refreshed = await db.playlist.findUnique({
    where: { id },
    include: playlistWithSongsInclude,
  });
  res.json(refreshed ? serializePlaylistWithSongs(refreshed) : null);
});

// PUT /api/playlists/:id/songs  (protected)  { order: string[] }
app.put("/api/playlists/:id/songs", requireAuth, async (req, res) => {
  const { id } = req.params;
  const body: { order?: string[] } = req.body || {};
  if (!Array.isArray(body.order)) {
    res.status(400).json({ error: "order must be an array of songIds" });
    return;
  }

  await db.$transaction(
    body.order.map((songId, idx) =>
      db.songOnPlaylist.update({
        where: { songId_playlistId: { songId, playlistId: id } },
        data: { order: idx },
      }),
    ),
  );

  const refreshed = await db.playlist.findUnique({
    where: { id },
    include: playlistWithSongsInclude,
  });
  res.json(refreshed ? serializePlaylistWithSongs(refreshed) : null);
});

// ---------- Artwork ----------
// GET /api/artwork/:filename — serve a stored artwork image (with caching).
app.get("/api/artwork/:filename", async (req, res) => {
  const { filename } = req.params;

  // Guard against path traversal — only allow a bare filename, no separators.
  const safe = path.basename(filename);
  if (safe !== filename || safe.includes("..")) {
    res.status(400).json({ error: "Invalid filename" });
    return;
  }

  const ext = path.extname(safe).toLowerCase();
  const mime =
    ext === ".png"
      ? "image/png"
      : ext === ".webp"
        ? "image/webp"
        : "image/jpeg";

  let buf: Buffer;
  try {
    buf = await readFile(resolveArtworkPath(safe));
  } catch {
    res.status(404).json({ error: "Artwork not found" });
    return;
  }

  res.status(200);
  res.setHeader("Content-Type", mime);
  res.setHeader("Cache-Control", "public, max-age=86400, immutable");
  res.setHeader("Content-Length", String(buf.length));
  res.send(buf);
});

// ---------- Stats ----------
// GET /api/stats — counts for the home dashboard + recently added + top played.
app.get("/api/stats", async (_req, res) => {
  const [
    songCount,
    albumCount,
    artistCount,
    playlistCount,
    recentSongs,
    recentAlbums,
    recentPlaylists,
    topSongs,
  ] = await Promise.all([
    db.song.count(),
    db.album.count(),
    db.artist.count(),
    db.playlist.count(),
    db.song.findMany({
      take: 6,
      orderBy: { createdAt: "desc" },
      include: songInclude,
    }),
    db.album.findMany({
      take: 6,
      orderBy: { createdAt: "desc" },
      include: { artist: true, songs: true },
    }),
    db.playlist.findMany({
      take: 6,
      orderBy: { createdAt: "desc" },
      include: { songs: true },
    }),
    db.song.findMany({
      take: 8,
      orderBy: { playCount: "desc" },
      include: songInclude,
    }),
  ]);

  res.json({
    counts: {
      songs: songCount,
      albums: albumCount,
      artists: artistCount,
      playlists: playlistCount,
    },
    recentSongs: recentSongs.map((s) =>
      serializeSong({ ...s, artist: s.artist ?? null, albums: s.albums ?? [] }),
    ),
    recentAlbums: recentAlbums.map((a) =>
      serializeAlbum({ ...a, artist: a.artist ?? null, songs: a.songs ?? [] }),
    ),
    recentPlaylists: recentPlaylists.map((p) =>
      serializePlaylist(p, { songCount: p.songs.length }),
    ),
    topSongs: topSongs.map((s) =>
      serializeSong({ ...s, artist: s.artist ?? null, albums: s.albums ?? [] }),
    ),
  });
});

// ------------------------------------------------------------
// 404 + error handlers
// ------------------------------------------------------------
app.use((req, res) => {
  res.status(404).json({ error: "Not found", path: req.path });
});

app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  // multer file-size errors land here
  if (
    err &&
    typeof err === "object" &&
    "code" in err &&
    err.code === "LIMIT_FILE_SIZE"
  ) {
    res.status(413).json({ error: "File too large (200 MB max)" });
    return;
  }
  console.error("[musicbox] unhandled error:", err);
  res.status(500).json({ error: "Internal server error" });
});

// ------------------------------------------------------------
// Boot
// ------------------------------------------------------------
async function main() {
  await ensureStorageDirs();
  app.listen(PORT, () => {
    console.log(`[musicbox] API listening on :${PORT}`);
    console.log(`[musicbox] AUDIO_DIR    = ${AUDIO_DIR}`);
    console.log(`[musicbox] ARTWORK_DIR  = ${ARTWORK_DIR}`);
    console.log(
      `[musicbox] NODE_ENV     = ${process.env.NODE_ENV || "development"}`,
    );
  });
}

main()
  .catch((err) => {
    console.error("[musicbox] failed to start:", err);
    process.exit(1);
  })
  .finally(async () => {
    // Prisma disconnect is handled on process exit
  });

process.on("SIGTERM", async () => {
  console.log("[musicbox] SIGTERM received, shutting down...");
  await db.$disconnect();
  process.exit(0);
});
process.on("SIGINT", async () => {
  console.log("[musicbox] SIGINT received, shutting down...");
  await db.$disconnect();
  process.exit(0);
});
