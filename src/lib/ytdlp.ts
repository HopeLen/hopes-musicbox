// Hope's Musicbox — yt-dlp wrapper
//
// Downloads the audio track of a YouTube (or yt-dlp-supported) URL to a temp MP3
// file and returns the path + the metadata yt-dlp could extract. The actual
// audio-tag parsing (duration, embedded art) is done separately with music-metadata.
//
// yt-dlp is invoked as a child process. On the user's home lab (residential IP)
// this Just Works; on cloud IPs YouTube may challenge with a "confirm you're not
// a bot" page — in that case set MUSICBOX_YT_COOKIES to a cookies.txt file path.

import { spawn } from "child_process";
import { mkdtemp, rm, readFile } from "fs/promises";
import { tmpdir } from "os";
import path from "path";
import { randomUUID } from "crypto";

const YT_DLP_BIN = process.env.MUSICBOX_YT_DLP_BIN || "yt-dlp";
const COOKIES_FILE = process.env.MUSICBOX_YT_COOKIES || "";

export interface YtDlpResult {
  /** Absolute path to the downloaded mp3 file. */
  filePath: string;
  /** Title scraped from the page (often the video title). */
  title: string | null;
  /** Channel/uploader name (a reasonable default for "artist"). */
  uploader: string | null;
  /** YouTube video id. */
  videoId: string | null;
  /** Original webpage URL. */
  webpageUrl: string | null;
  /** Seconds, if yt-dlp reported it (music-metadata is the source of truth). */
  duration: number | null;
}

function runYtDlp(
  args: string[],
): Promise<{ stdout: string; stderr: string; code: number }> {
  return new Promise((resolve, reject) => {
    const proc = spawn(YT_DLP_BIN, args, { stdio: ["ignore", "pipe", "pipe"] });
    let stdout = "";
    let stderr = "";
    proc.stdout.on("data", (d) => (stdout += d.toString()));
    proc.stderr.on("data", (d) => (stderr += d.toString()));
    proc.on("error", (err) => reject(err));
    proc.on("close", (code) => resolve({ stdout, stderr, code: code ?? 0 }));
  });
}

/**
 * Download `url` as an mp3. Returns the file path + scraped metadata.
 * Throws a user-friendly Error if the download fails (incl. bot-detection).
 */
export async function downloadYoutubeAudio(url: string): Promise<YtDlpResult> {
  // Validate the URL shape — yt-dlp supports many sites, so we don't restrict
  // to youtube.com only, but we do require an http(s) URL.
  let parsed: URL;
  try {
    parsed = new URL(url);
    if (!/^https?:$/.test(parsed.protocol)) throw new Error("bad protocol");
  } catch {
    throw new Error("Please provide a valid http(s) video URL.");
  }

  const workDir = await mkdtemp(path.join(tmpdir(), "musicbox-yt-"));
  const outTemplate = path.join(workDir, `${randomUUID()}.%(ext)s`);

  const args = [
    "--no-playlist",
    "--no-warnings",
    "--no-check-certificate",
    "-f",
    "bestaudio/best",
    "-x",
    "--audio-format",
    "mp3",
    "--audio-quality",
    "0",
    "--embed-thumbnail",
    "--add-metadata",
    "-o",
    outTemplate,
    "--print-json",
    url,
  ];
  if (COOKIES_FILE) {
    args.splice(2, 0, "--cookies", COOKIES_FILE);
  }

  const { stdout, stderr, code } = await runYtDlp(args);

  if (code !== 0) {
    // Best-effort cleanup of the temp dir.
    const opts = { recursive: true, force: true };
    rm(workDir, opts).catch(() => {});
    const lower = stderr.toLowerCase();
    if (lower.includes("sign in to confirm") || lower.includes("not a bot")) {
      throw new Error(
        'YouTube is blocking this download with a "confirm you are not a bot" challenge. ' +
          "This usually happens from cloud/datacenter IPs. Run yt-dlp from a residential connection, " +
          "or set MUSICBOX_YT_COOKIES to a cookies.txt file exported from a logged-in browser.",
      );
    }
    if (
      lower.includes("private") ||
      lower.includes("unavailable") ||
      lower.includes("removed")
    ) {
      throw new Error(
        "This video is unavailable, private, or has been removed.",
      );
    }
    throw new Error(
      `yt-dlp failed (exit ${code}): ${stderr.split("\n").slice(-3).join(" ").trim() || stdout.slice(-200)}`,
    );
  }

  // yt-dlp prints the JSON metadata to stdout (last line).
  const lines = stdout.trim().split("\n").filter(Boolean);
  let meta: Record<string, unknown> = {};
  for (let i = lines.length - 1; i >= 0; i--) {
    try {
      meta = JSON.parse(lines[i]);
      break;
    } catch {
      /* keep scanning */
    }
  }

  // Find the produced file (the only audio file in the work dir).
  const { readdir } = await import("fs/promises");
  const files = (await readdir(workDir)).filter((f) =>
    /\.(mp3|m4a|opus|webm|wav)$/i.test(f),
  );
  if (files.length === 0) {
    rm(workDir, { recursive: true, force: true }).catch(() => {});
    throw new Error("yt-dlp finished but produced no audio file.");
  }
  const filePath = path.join(workDir, files[0]!);

  return {
    filePath,
    title: typeof meta.title === "string" ? meta.title : null,
    uploader:
      typeof meta.uploader === "string"
        ? meta.uploader
        : typeof meta.channel === "string"
          ? meta.channel
          : null,
    videoId: typeof meta.id === "string" ? meta.id : null,
    webpageUrl: typeof meta.webpage_url === "string" ? meta.webpage_url : url,
    duration:
      typeof meta.duration === "number" ? Math.round(meta.duration) : null,
  };
}

/** Read the downloaded file into a buffer and clean up its temp dir. */
export async function readAndCleanup(result: YtDlpResult): Promise<Buffer> {
  const buf = await readFile(result.filePath);
  await rm(path.dirname(result.filePath), {
    recursive: true,
    force: true,
  }).catch(() => {});
  return buf;
}
