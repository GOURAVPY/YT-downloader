import { handler, options } from "@/lib/http";
import { version } from "@/lib/ytdlp";
import { stats } from "@/lib/jobs";
import { apiEnabled } from "@/lib/youtube-api";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = handler(async () => {
  const v = await version();
  return { ok: !!v, yt_dlp: v, youtube_api: apiEnabled(), ...stats() };
}, { auth: false, limit: false });
export const OPTIONS = options;
