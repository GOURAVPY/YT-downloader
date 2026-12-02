import { handler, options } from "@/lib/http";
import { version } from "@/lib/ytdlp";
import { stats } from "@/lib/jobs";
import { apiEnabled } from "@/lib/youtube-api";
import { config } from "@/lib/config";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = handler(async () => {
  const v = await version();
  // "bundled" = shipped inside the app folder, "custom" = a set path, "system" = found on PATH
  const where = (p) => (!p || !/[\\/]/.test(p) ? "system" : p.startsWith(process.cwd()) ? "bundled" : "custom");
  return { ok: !!v, yt_dlp: v, yt_dlp_source: where(config.ytdlpPath), ffmpeg: where(config.ffmpegPath), youtube_api: apiEnabled(), ...stats() };
}, { auth: false, limit: false });
export const OPTIONS = options;
