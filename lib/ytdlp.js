import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { config, HEIGHTS, FORMATS } from "./config.js";
import { ApiError, ytdlpError } from "./errors.js";

const YT_RE =
  /^(https?:\/\/)?(www\.|m\.|music\.)?(youtube\.com\/(watch\?(.*&)?v=|shorts\/|live\/|embed\/)|youtu\.be\/)([\w-]{11})/;

export function checkUrl(url) {
  url = String(url || "").trim();
  if (!YT_RE.test(url)) throw new ApiError(400, "invalid_url", "Please send a valid YouTube video or Shorts link.");
  if (config.blockedIds.has(videoIdOf(url)))
    throw new ApiError(451, "blocked_by_owner", "This video can't be downloaded here at the owner's request.");
  return url;
}

export const videoIdOf = (url) => (String(url).match(YT_RE) || [])[6];

/** Always pass a clean watch URL to yt-dlp (drops playlist/tracking params). */
export const canonicalUrl = (url) => `https://www.youtube.com/watch?v=${videoIdOf(url)}`;

export function checkFormat(fmt) {
  if (!FORMATS.has(fmt)) throw new ApiError(400, "invalid_format", `Format must be one of: ${[...FORMATS].join(", ")}`);
  return fmt;
}

function baseArgs() {
  const a = ["--no-playlist", "--no-warnings", "--socket-timeout", "20", "--retries", "3", "--no-cache-dir"];
  if (config.jsRuntime) a.push("--js-runtimes", config.jsRuntime);
  if (config.ffmpegPath) a.push("--ffmpeg-location", config.ffmpegPath);
  if (config.proxy) a.push("--proxy", config.proxy);
  if (config.cookies && fs.existsSync(config.cookies)) {
    // yt-dlp rewrites the cookie file, and Render secret files are read-only, so use a copy
    const copy = path.join(config.workDir, "cookies.txt");
    try {
      fs.mkdirSync(config.workDir, { recursive: true });
      if (!fs.existsSync(copy)) fs.copyFileSync(config.cookies, copy);
      a.push("--cookies", copy);
    } catch {}
  }
  return a;
}

/** Run yt-dlp. Resolves {stdout, stderr}; rejects with ApiError. */
export function run(args, { timeoutMs = 120000, onLine, onSpawn } = {}) {
  return new Promise((resolve, reject) => {
    let p;
    try {
      p = spawn(config.ytdlpPath, args, { stdio: ["ignore", "pipe", "pipe"] });
    } catch {
      return reject(new ApiError(500, "ytdlp_missing", "yt-dlp is not installed on the server."));
    }
    onSpawn?.(p);
    let out = "", err = "", buf = "";
    const t = setTimeout(() => p.kill("SIGKILL"), timeoutMs);
    p.stdout.on("data", (d) => {
      const s = d.toString();
      out += s;
      if (onLine) {
        buf += s;
        const lines = buf.split("\n");
        buf = lines.pop();
        lines.forEach(onLine);
      }
    });
    p.stderr.on("data", (d) => {
      err += d.toString();
      if (err.length > 20000) err = err.slice(-20000);
    });
    p.on("error", () => {
      clearTimeout(t);
      reject(new ApiError(500, "ytdlp_missing", "yt-dlp is not installed on the server."));
    });
    p.on("close", (code, sig) => {
      clearTimeout(t);
      if (sig === "SIGKILL") return reject(new ApiError(504, "timeout", "Took too long. Try a lower quality."));
      if (sig) return reject(new ApiError(499, "cancelled", "Cancelled."));
      if (code === 0) return resolve({ stdout: out, stderr: err });
      if (err.trim()) console.error("[yt-dlp]", err.trim().split("\n").slice(-3).join(" | "));
      reject(ytdlpError(err));
    });
  });
}

const g = globalThis;
g.__tfInfoCache ??= new Map();

export async function getInfo(url) {
  const key = videoIdOf(url);
  const hit = g.__tfInfoCache.get(key);
  if (hit && Date.now() - hit.at < 10 * 60000) return hit.data;
  const { stdout } = await run([...baseArgs(), "-J", canonicalUrl(url)], { timeoutMs: 60000 });
  let data;
  try { data = JSON.parse(stdout); } catch { throw new ApiError(502, "bad_response", "Couldn't read video details."); }
  g.__tfInfoCache.set(key, { at: Date.now(), data });
  if (g.__tfInfoCache.size > 500) g.__tfInfoCache.delete(g.__tfInfoCache.keys().next().value);
  return data;
}

export function shapeInfo(d) {
  const heights = new Set(
    (d.formats || []).filter((f) => f.vcodec && f.vcodec !== "none" && f.height).map((f) => f.height)
  );
  const duration = d.duration || 0;
  return {
    id: d.id,
    title: d.title,
    channel: d.uploader || d.channel || null,
    duration,
    views: d.view_count ?? null,
    upload_date: d.upload_date || null,
    thumbnail: `https://i.ytimg.com/vi/${d.id}/maxresdefault.jpg`,
    thumbnail_fallback: d.thumbnail || `https://i.ytimg.com/vi/${d.id}/hqdefault.jpg`,
    is_live: !!d.is_live,
    too_long: duration > config.maxDurationMin * 60,
    max_minutes: config.maxDurationMin,
    source: "ytdlp",
    options: [
      ...HEIGHTS.filter((h) => heights.has(h)).map((h) => ({
        id: `mp4-${h}`, label: { 2160: "4K", 1440: "2K" }[h] || `${h}p`, kind: "video", hd: h >= 720,
      })),
      { id: "mp3", label: "MP3 Audio", kind: "audio", hd: false },
      { id: "m4a", label: "M4A Audio", kind: "audio", hd: false },
    ],
  };
}

export function downloadArgs(fmt, outDir) {
  const a = [
    ...baseArgs(),
    "-o", path.join(outDir, "%(id)s.%(ext)s"),
    "--max-filesize", config.maxFileSize,
    "--newline",
    "--progress-template", "download:PROG %(progress._percent_str)s %(progress._speed_str)s %(progress._eta_str)s",
  ];
  if (fmt.startsWith("mp4-")) {
    const h = fmt.split("-")[1];
    // prefer H.264 + AAC so the MP4 plays everywhere (phones, Windows, WhatsApp)
    a.push(
      "-f", `bv*[height<=${h}][vcodec^=avc1]+ba[ext=m4a]/bv*[height<=${h}][ext=mp4]+ba[ext=m4a]/bv*[height<=${h}]+ba/b[height<=${h}]/b`,
      "--merge-output-format", "mp4"
    );
  } else if (fmt === "mp3") {
    a.push("-f", "ba/b", "-x", "--audio-format", "mp3", "--audio-quality", "192K");
  } else {
    a.push("-f", "ba[ext=m4a]/ba/b", "-x", "--audio-format", "m4a");
  }
  return a;
}

export async function version() {
  try { return (await run(["--version"], { timeoutMs: 10000 })).stdout.trim(); } catch { return null; }
}
