import { handler, options, readBody } from "@/lib/http";
import { checkUrl, getInfo, shapeInfo, videoIdOf } from "@/lib/ytdlp";
import { config } from "@/lib/config";
import * as yt from "@/lib/youtube-api";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function info(req) {
  const body = await readBody(req);
  const q = new URL(req.url).searchParams;
  const url = checkUrl(q.get("url") ?? body.url);
  const source = q.get("source") ?? body.source;
  // with YT_API_KEY set, details come from the API (fast, no yt-dlp call). ?source=ytdlp gives exact qualities.
  if (yt.apiEnabled() && source !== "ytdlp") {
    try {
      return await yt.infoFromApi(videoIdOf(url), config.maxDurationMin);
    } catch (e) {
      if (e.code === "unavailable") throw e;
    }
  }
  return shapeInfo(await getInfo(url));
}
export const GET = handler(info);
export const POST = handler(info);
export const OPTIONS = options;
