import { handler, options } from "@/lib/http";
import { ApiError } from "@/lib/errors";
import * as yt from "@/lib/youtube-api";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = handler(async (req) => {
  const q = new URL(req.url).searchParams;
  if (!q.get("url")) throw new ApiError(400, "missing_channel", "Send a channel link in ?url=");
  return yt.channelVideos({ channel: q.get("url"), pageToken: q.get("page_token") || undefined, max: Number(q.get("max")) || 24 });
});
export const OPTIONS = options;
