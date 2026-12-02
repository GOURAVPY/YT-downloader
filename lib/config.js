import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const env = (k, d) => (process.env[k] === undefined || process.env[k] === "" ? d : process.env[k]);
const list = (v) => String(v || "").split(",").map((s) => s.trim()).filter(Boolean);
const isFile = (p) => { try { return fs.statSync(p).isFile(); } catch { return false; } };
const isPath = (p) => /[\\/]/.test(p);

// Order: a YTDLP_PATH file that exists here, then ./bin/yt-dlp from the build, then a command on PATH.
// A full path that doesn't exist on this machine (e.g. a Windows path on Linux) is skipped.
function pickYtdlp() {
  const set = env("YTDLP_PATH", "");
  if (set && isPath(set) && isFile(set)) return set;
  const built = path.join(process.cwd(), "bin", "yt-dlp");
  if (isFile(built)) return built;
  return set && !isPath(set) ? set : "yt-dlp";
}

// FFMPEG_PATH, else the ffmpeg-static package if installed, else "" (yt-dlp finds ffmpeg on PATH)
function pickFfmpeg() {
  const set = env("FFMPEG_PATH", "");
  if (set) return set;
  const pkg = path.join(process.cwd(), "node_modules", "ffmpeg-static", process.platform === "win32" ? "ffmpeg.exe" : "ffmpeg");
  return isFile(pkg) ? pkg : "";
}

export const config = {
  ytdlpPath: pickYtdlp(),
  ffmpegPath: pickFfmpeg(),
  // yt-dlp needs a JavaScript runtime for YouTube. "node" is already in the container.
  jsRuntime: env("YTDLP_JS_RUNTIME", "node"),
  maxDurationMin: Number(env("MAX_DURATION_MIN", 180)),
  // minutes one download may run before it is stopped
  jobTimeoutMin: Number(env("JOB_TIMEOUT_MIN", 60)),
  maxConcurrent: Number(env("MAX_CONCURRENT", 2)),
  rateLimitPerMin: Number(env("RATE_LIMIT_PER_MIN", 30)),
  fileTtlMin: Number(env("FILE_TTL_MIN", 30)),
  maxFileSize: env("MAX_FILESIZE", "5G"),
  proxy: env("YTDLP_PROXY", ""),
  // Render "Secret Files" are mounted at /etc/secrets/<name>
  cookies: env("YTDLP_COOKIES", "/etc/secrets/cookies.txt"),
  apiKeys: list(env("API_KEYS", "")),
  // DMCA: comma-separated YouTube video IDs this site must refuse
  blockedIds: new Set(list(env("BLOCKED_VIDEO_IDS", ""))),
  allowWeb: env("ALLOW_WEB", "true") === "true",
  corsOrigins: env("CORS_ORIGINS", "*"),
  workDir: env("WORK_DIR", path.join(os.tmpdir(), "tubefield")),
  ytApiKey: env("YT_API_KEY", ""),
  ytApiBase: env("YT_API_BASE", "https://www.googleapis.com/youtube/v3"),
  ytApiCacheMin: Number(env("YT_API_CACHE_MIN", 30)),
};

export const HEIGHTS = [2160, 1440, 1080, 720, 480, 360, 240, 144];
export const FORMATS = new Set([...HEIGHTS.map((h) => `mp4-${h}`), "mp3", "m4a"]);
