import { handler, options } from "@/lib/http";
import { ApiError } from "@/lib/errors";
import * as yt from "@/lib/youtube-api";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = handler(async (req) => {
  const q = new URL(req.url).searchParams;
  const term = (q.get("q") || "").trim();
  if (!term) throw new ApiError(400, "missing_query", "Send a search term in ?q=");
  const order = q.get("order"), duration = q.get("duration");
  return yt.search({
    q: term.slice(0, 200),
    pageToken: q.get("page_token") || undefined,
    max: Number(q.get("max")) || 12,
    order: ["relevance", "date", "viewCount", "rating"].includes(order) ? order : "relevance",
    duration: ["short", "medium", "long"].includes(duration) ? duration : undefined,
  });
});
export const OPTIONS = options;
