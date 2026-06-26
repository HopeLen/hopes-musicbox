// Hope's Musicbox — Demo data seeder
//
// Generates album/playlist cover art (z-ai-web-dev-sdk) + sample audio tracks
// (ffmpeg) and seeds the database with artists/albums/songs/playlists so the app
// has a populated, browsable, playable library out of the box.
//
// Run: bun run scripts/seed-demo.ts
//
// Idempotent: if a song with the same title+artist exists, it is skipped.

import ZAI from "z-ai-web-dev-sdk";
import { execSync } from "child_process";
import path from "path";
import fs from "fs/promises";
import { randomUUID } from "crypto";
import { PrismaClient } from "@prisma/client";

const db = new PrismaClient();

const AUDIO_DIR =
  process.env.MUSICBOX_AUDIO_DIR || path.join(process.cwd(), "storage/audio");
const ARTWORK_DIR =
  process.env.MUSICBOX_ARTWORK_DIR ||
  path.join(process.cwd(), "storage/artwork");

// ---- Demo library definition ----
interface DemoTrack {
  title: string;
  duration: number; // seconds (also used as the generated audio length)
  // chord frequencies for ffmpeg generation (a pleasant ambient pad)
  chord: number[];
}
interface DemoAlbum {
  artist: string;
  title: string;
  year: number;
  coverPrompt: string;
  tracks: DemoTrack[];
}
interface DemoPlaylist {
  name: string;
  description: string;
  coverPrompt: string;
  pickTitles: string[]; // song titles to include
}

const LIBRARY: DemoAlbum[] = [
  {
    artist: "Aurora Vale",
    title: "Neon Horizon",
    year: 2023,
    coverPrompt:
      "Album cover art, retro synthwave aesthetic, neon pink and teal gradient city skyline at night, grid horizon, glowing sun, 80s retro futuristic, high quality, square",
    tracks: [
      { title: "Midnight Drive", duration: 38, chord: [220, 277.18, 329.63] }, // A major
      {
        title: "Synthetic Dreams",
        duration: 44,
        chord: [261.63, 329.63, 392.0],
      }, // C major
      { title: "Chrome Sunset", duration: 36, chord: [196.0, 246.94, 293.66] }, // G major
      { title: "Electric Pulse", duration: 52, chord: [174.61, 220.0, 261.63] }, // F major
    ],
  },
  {
    artist: "The Midnight Drifters",
    title: "Velvet Rain",
    year: 2022,
    coverPrompt:
      "Album cover art, moody noir jazz lounge at night, rain on window, amber streetlight glow, smoky atmosphere, deep teal and gold, cinematic, high quality, square",
    tracks: [
      { title: "Smoke & Mirrors", duration: 46, chord: [220, 261.63, 329.63] }, // A minor
      { title: "Blue Hour", duration: 40, chord: [246.94, 293.66, 369.99] }, // B minor
      { title: "Last Call", duration: 54, chord: [196.0, 233.08, 293.66] }, // G minor
      { title: "Afterglow", duration: 34, chord: [174.61, 207.65, 261.63] }, // F minor
    ],
  },
  {
    artist: "Kai Sunaga",
    title: "Paper Lanterns",
    year: 2024,
    coverPrompt:
      "Album cover art, serene Japanese garden at night with glowing paper lanterns reflecting on calm water, cherry blossoms, deep indigo and warm orange, peaceful, high quality, square",
    tracks: [
      {
        title: "Floating Worlds",
        duration: 48,
        chord: [261.63, 311.13, 392.0],
      }, // C sus
      { title: "Temple Bells", duration: 36, chord: [220, 277.18, 369.99] }, // A major var
      { title: "River Mist", duration: 52, chord: [196.0, 246.94, 311.13] }, // G sus
    ],
  },
  {
    artist: "Lumen Skye",
    title: "Chasing Daylight",
    year: 2023,
    coverPrompt:
      "Album cover art, dreamy golden hour sunrise over misty mountain valleys, soft pastel sky, warm light rays, uplifting ambient, ethereal, high quality, square",
    tracks: [
      { title: "Golden Hour", duration: 40, chord: [261.63, 329.63, 392.0] }, // C major
      { title: "Open Skies", duration: 44, chord: [293.66, 369.99, 440.0] }, // D major
      { title: "Paper Planes", duration: 34, chord: [220, 277.18, 329.63] }, // A major
      { title: "Sunrise Avenue", duration: 48, chord: [196.0, 246.94, 293.66] }, // G major
    ],
  },
];

const PLAYLISTS: DemoPlaylist[] = [
  {
    name: "Late Night Coding",
    description: "Deep, focused ambient tracks for the small hours.",
    coverPrompt:
      "Playlist cover art, dark moody desk scene at night, glowing monitor with code, ambient purple and teal light, coffee cup, minimalist, high quality, square",
    pickTitles: [
      "Midnight Drive",
      "Synthetic Dreams",
      "Smoke & Mirrors",
      "Last Call",
      "Floating Worlds",
    ],
  },
  {
    name: "Morning Focus",
    description: "Calm, uplifting tones to start the day.",
    coverPrompt:
      "Playlist cover art, bright morning sunlight through window onto a clean desk with a plant and notebook, warm and fresh, soft pastels, high quality, square",
    pickTitles: [
      "Golden Hour",
      "Open Skies",
      "Sunrise Avenue",
      "River Mist",
      "Afterglow",
    ],
  },
];

// ---- Helpers ----
async function generateCover(
  prompt: string,
  filename: string,
): Promise<string | null> {
  const fullPath = path.join(ARTWORK_DIR, filename);
  try {
    const zai = await ZAI.create();
    const response = await zai.images.generations.create({
      prompt,
      size: "1024x1024",
    });
    const b64 = response.data[0]?.base64;
    if (!b64) return null;
    await fs.writeFile(fullPath, Buffer.from(b64, "base64"));
    console.log(`  ✓ artwork: ${filename}`);
    return filename;
  } catch (e) {
    console.warn(
      `  ⚠ artwork generation failed for ${filename}:`,
      (e as Error).message,
    );
    return null;
  }
}

function generateAudio(
  chord: number[],
  duration: number,
  filename: string,
): string {
  const fullPath = path.join(AUDIO_DIR, filename);
  // Layer sine waves for each chord tone, add tremolo + reverb + fades.
  const inputs = chord
    .map(
      (f) => `-f lavfi -i sine=frequency=${f.toFixed(2)}:duration=${duration}`,
    )
    .join(" ");
  const mix = `[0:a][1:a][2:a]amix=inputs=3:duration=longest:weights=1 1 1`;
  const filters = `${mix},tremolo=f=0.4:d=0.25,aecho=0.85:0.9:600|1200:0.35|0.25,afade=t=in:st=0:d=2.5,afade=t=out:st=${(duration - 3).toFixed(2)}:d=2.5,volume=0.5`;
  const cmd = `ffmpeg -y ${inputs} -filter_complex "${filters}" -t ${duration} -c:a libmp3lame -b:a 128k "${fullPath}" -loglevel error`;
  execSync(cmd, { stdio: "pipe" });
  console.log(`  ✓ audio: ${filename} (${duration}s)`);
  return filename;
}

async function main() {
  await fs.mkdir(AUDIO_DIR, { recursive: true });
  await fs.mkdir(ARTWORK_DIR, { recursive: true });

  console.log("Generating album + playlist cover art…");
  // Pre-generate all covers in parallel-ish (SDK calls)
  const albumCovers: Record<string, string | null> = {};
  const coverJobs: Promise<void>[] = [];
  for (const album of LIBRARY) {
    const key = `${album.artist}|${album.title}`;
    const filename = `${randomUUID()}.jpg`;
    coverJobs.push(
      generateCover(album.coverPrompt, filename).then((p) => {
        albumCovers[key] = p;
      }),
    );
  }
  const playlistCovers: Record<string, string | null> = {};
  for (const p of PLAYLISTS) {
    const filename = `${randomUUID()}.jpg`;
    coverJobs.push(
      generateCover(p.coverPrompt, filename).then((art) => {
        playlistCovers[p.name] = art;
      }),
    );
  }
  await Promise.all(coverJobs);

  console.log("\nSeeding database + generating audio…");
  const songTitleToId: Record<string, string> = {};

  for (const album of LIBRARY) {
    const cover = albumCovers[`${album.artist}|${album.title}`];
    // Upsert artist
    const artist = await db.artist.upsert({
      where: { name: album.artist },
      update: { imageUrl: cover ?? undefined },
      create: { name: album.artist, imageUrl: cover },
    });

    // Check if album already exists (by title+artist)
    let albumRow = await db.album.findFirst({
      where: { title: album.title, artistId: artist.id },
    });
    if (!albumRow) {
      albumRow = await db.album.create({
        data: {
          title: album.title,
          releaseYear: album.year,
          imageUrl: cover,
          artistId: artist.id,
        },
      });
      console.log(`+ Album: ${album.title} — ${album.artist}`);
    } else {
      console.log(`= Album exists: ${album.title}`);
    }

    for (let i = 0; i < album.tracks.length; i++) {
      const track = album.tracks[i];
      const existing = await db.song.findFirst({
        where: { title: track.title, artistId: artist.id },
      });
      if (existing) {
        songTitleToId[track.title] = existing.id;
        // ensure junction exists
        await db.songOnAlbum.upsert({
          where: {
            songId_albumId: { songId: existing.id, albumId: albumRow.id },
          },
          update: {},
          create: {
            songId: existing.id,
            albumId: albumRow.id,
            trackNumber: i + 1,
          },
        });
        console.log(`  = song exists: ${track.title}`);
        continue;
      }

      const audioFilename = `${randomUUID()}.mp3`;
      generateAudio(track.chord, track.duration, audioFilename);

      const song = await db.song.create({
        data: {
          title: track.title,
          duration: track.duration,
          audioUrl: audioFilename,
          mimeType: "audio/mpeg",
          artistId: artist.id,
          playCount: Math.floor(Math.random() * 40),
        },
      });
      await db.songOnAlbum.create({
        data: { songId: song.id, albumId: albumRow.id, trackNumber: i + 1 },
      });
      songTitleToId[track.title] = song.id;
      console.log(`  + song: ${track.title}`);
    }
  }

  console.log("\nSeeding playlists…");
  for (const p of PLAYLISTS) {
    const cover = playlistCovers[p.name];
    let playlist = await db.playlist.findFirst({ where: { name: p.name } });
    if (!playlist) {
      playlist = await db.playlist.create({
        data: { name: p.name, description: p.description, imageUrl: cover },
      });
    } else {
      await db.playlist.update({
        where: { id: playlist.id },
        data: { imageUrl: cover ?? undefined, description: p.description },
      });
    }
    let order = 0;
    for (const title of p.pickTitles) {
      const songId = songTitleToId[title];
      if (!songId) {
        console.warn(`  ⚠ song not found for playlist: ${title}`);
        continue;
      }
      await db.songOnPlaylist.upsert({
        where: { songId_playlistId: { songId, playlistId: playlist.id } },
        update: { order },
        create: { songId, playlistId: playlist.id, order },
      });
      order++;
    }
    console.log(`+ Playlist: ${p.name} (${order} songs)`);
  }

  const counts = {
    songs: await db.song.count(),
    albums: await db.album.count(),
    artists: await db.artist.count(),
    playlists: await db.playlist.count(),
  };
  console.log("\n✅ Seed complete:", counts);
}

main()
  .catch((e) => {
    console.error("Seed failed:", e);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
