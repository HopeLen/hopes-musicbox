// Hope's Musicbox — regenerate missing artwork covers sequentially (with delays
// to avoid the 429 rate limit). Updates albums + playlists whose imageUrl is null.

import ZAI from "z-ai-web-dev-sdk";
import { PrismaClient } from "@prisma/client";
import { randomUUID } from "crypto";
import path from "path";
import fs from "fs/promises";

const db = new PrismaClient();
const ARTWORK_DIR =
  process.env.MUSICBOX_ARTWORK_DIR ||
  path.join(process.cwd(), "storage/artwork");

const PROMPTS: Record<string, string> = {
  "Neon Horizon|Aurora Vale":
    "Album cover art, retro synthwave aesthetic, neon pink and teal gradient city skyline at night, grid horizon, glowing sun, 80s retro futuristic, high quality, square",
  "Velvet Rain|The Midnight Drifters":
    "Album cover art, moody noir jazz lounge at night, rain on window, amber streetlight glow, smoky atmosphere, deep teal and gold, cinematic, high quality, square",
  "Paper Lanterns|Kai Sunaga":
    "Album cover art, serene Japanese garden at night with glowing paper lanterns reflecting on calm water, cherry blossoms, deep indigo and warm orange, peaceful, high quality, square",
  "Chasing Daylight|Lumen Skye":
    "Album cover art, dreamy golden hour sunrise over misty mountain valleys, soft pastel sky, warm light rays, uplifting ambient, ethereal, high quality, square",
  "Late Night Coding":
    "Playlist cover art, dark moody desk scene at night, glowing monitor with code, ambient purple and teal light, coffee cup, minimalist, high quality, square",
  "Morning Focus":
    "Playlist cover art, bright morning sunlight through window onto a clean desk with a plant and notebook, warm and fresh, soft pastels, high quality, square",
};

async function gen(prompt: string): Promise<string> {
  const zai = await ZAI.create();
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const r = await zai.images.generations.create({
        prompt,
        size: "1024x1024",
      });
      const b64 = r.data[0]?.base64;
      if (!b64) throw new Error("no base64");
      const filename = `${randomUUID()}.jpg`;
      await fs.writeFile(
        path.join(ARTWORK_DIR, filename),
        Buffer.from(b64, "base64"),
      );
      return filename;
    } catch (e) {
      console.warn(`  attempt ${attempt + 1} failed: ${(e as Error).message}`);
      await new Promise((r) => setTimeout(r, 8000));
    }
  }
  throw new Error("gave up");
}

async function main() {
  await fs.mkdir(ARTWORK_DIR, { recursive: true });
  const zai = await ZAI.create();

  const albums = await db.album.findMany({
    where: { imageUrl: null },
    include: { artist: true },
  });
  console.log(`Missing album covers: ${albums.length}`);
  for (const album of albums) {
    const key = `${album.title}|${album.artist?.name ?? ""}`;
    const prompt = PROMPTS[key];
    if (!prompt) {
      console.warn(`  no prompt for ${key}`);
      continue;
    }
    console.log(`  generating cover for ${album.title}…`);
    try {
      const filename = await gen(prompt);
      await db.album.update({
        where: { id: album.id },
        data: { imageUrl: filename },
      });
      if (album.artistId) {
        await db.artist.update({
          where: { id: album.artistId },
          data: { imageUrl: filename },
        });
      }
      console.log(`  ✓ ${album.title} -> ${filename}`);
    } catch (e) {
      console.error(`  ✗ ${album.title}: ${(e as Error).message}`);
    }
    await new Promise((r) => setTimeout(r, 5000));
  }

  const playlists = await db.playlist.findMany({ where: { imageUrl: null } });
  console.log(`Missing playlist covers: ${playlists.length}`);
  for (const p of playlists) {
    const prompt = PROMPTS[p.name];
    if (!prompt) continue;
    console.log(`  generating cover for ${p.name}…`);
    try {
      const filename = await gen(prompt);
      await db.playlist.update({
        where: { id: p.id },
        data: { imageUrl: filename },
      });
      console.log(`  ✓ ${p.name} -> ${filename}`);
    } catch (e) {
      console.error(`  ✗ ${p.name}: ${(e as Error).message}`);
    }
    await new Promise((r) => setTimeout(r, 5000));
  }
  void zai;
  console.log("done");
}

main()
  .catch(console.error)
  .finally(() => db.$disconnect());
