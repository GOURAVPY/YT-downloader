/**
 * YouTube Data API v3 helpers — search, channel videos, fast video metadata.
 * The API never returns video files; downloads still go through yt-dlp.
 * Quota (default 10,000 units/day): search = 100 units, everything else = 1 unit.
 */

import { config, HEIGHTS } from "./config.js";
import { ApiError } from "./errors.js";

const KEY = config.ytApiKey;
const BASE = config.ytApiBase;
const CACHE_MIN = config.ytApiCacheMin;
const YtApiError = ApiError;

export const apiEnabled = () => !!KEY;

globalThis.__tfApiCache ??= new Map();
const cache = globalThis.__tfApiCache;
async function call(endpoint, params) {
  if (!KEY) throw new YtApiError(501, "api_not_configured", "Search needs YT_API_KEY on the server.");
  const qs = new URLSearchParams({ ...params, key: KEY });
  const url = `${BASE}/${endpoint}?${qs}`;
  const hit = cache.get(url);
  if (hit && Date.now() - hit.at < CACHE_MIN * 60000) return hit.data;

  let r;
  try { r = await fetch(url, { signal: AbortSignal.timeout(15000) }); }
  catch { throw new YtApiError(502, "api_unreachable", "Couldn't reach the YouTube API."); }
  const data = await r.json().catch(() => ({}));
  if (!r.ok) {
    const reason = data?.error?.errors?.[0]?.reason || "";
    if (reason.includes("quota")) throw new YtApiError(429, "quota_exceeded", "Daily search limit reached. Try again tomorrow.");
    if (r.status === 400 && reason === "keyInvalid") throw new YtApiError(500, "api_key_invalid", "Server API key is invalid.");
    if (r.status === 403) throw new YtApiError(500, "api_forbidden", "YouTube API refused the request (check key restrictions).");
    throw new YtApiError(502, "api_error", "YouTube API error.");
  }
  cache.set(url, { at: Date.now(), data });
  if (cache.size > 1000) cache.delete(cache.keys().next().value);
  return data;
}

// "PT1H2M3S" -> 3723
export function isoDuration(s = "") {
  const m = s.match(/P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/) || [];
  return (+m[1] || 0) * 86400 + (+m[2] || 0) * 3600 + (+m[3] || 0) * 60 + (+m[4] || 0);
}

const bestThumb = (t = {}) => (t.maxres || t.standard || t.high || t.medium || t.default || {}).url || null;

function shapeVideo(v) {
  return {
    id: v.id,
    url: `https://www.youtube.com/watch?v=${v.id}`,
    title: v.snippet?.title,
    channel: v.snippet?.channelTitle,
    channel_id: v.snippet?.channelId,
    published_at: v.snippet?.publishedAt,
    thumbnail: bestThumb(v.snippet?.thumbnails),
    duration: isoDuration(v.contentDetails?.duration),
    definition: v.contentDetails?.definition || null, // "hd" | "sd"
    views: v.statistics?.viewCount ? Number(v.statistics.viewCount) : null,
    likes: v.statistics?.likeCount ? Number(v.statistics.likeCount) : null,
    is_live: v.snippet?.liveBroadcastContent === "live",
  };
}

/** Full details for up to 50 ids, in the same order. */
export async function videosByIds(ids) {
  if (!ids.length) return [];
  const d = await call("videos", { part: "snippet,contentDetails,statistics", id: ids.join(","), maxResults: 50 });
  const byId = new Map((d.items || []).map((v) => [v.id, shapeVideo(v)]));
  return ids.map((id) => byId.get(id)).filter(Boolean);
}

export async function search({ q, pageToken, max = 12, order = "relevance", duration }) {
  const params = { part: "snippet", q, type: "video", maxResults: Math.min(50, Math.max(1, max)), order, safeSearch: "moderate" };
  if (pageToken) params.pageToken = pageToken;
  if (duration) params.videoDuration = duration; // short | medium | long
  const d = await call("search", params);
  const ids = (d.items || []).map((i) => i.id?.videoId).filter(Boolean);
  return { query: q, items: await videosByIds(ids), next_page_token: d.nextPageToken || null, total: d.pageInfo?.totalResults ?? null };
}

/** Accepts @handle, /channel/UC..., /c/name, /user/name or a bare UC id / @handle. */
async function resolveChannel(input) {
  const s = String(input || "").trim();
  let m;
  const parts = "snippet,contentDetails,statistics";
  if ((m = s.match(/(UC[\w-]{22})/))) return call("channels", { part: parts, id: m[1] });
  if ((m = s.match(/@([\w.\-]+)/))) return call("channels", { part: parts, forHandle: "@" + m[1] });
  if ((m = s.match(/youtube\.com\/user\/([\w.\-]+)/))) return call("channels", { part: parts, forUsername: m[1] });
  if ((m = s.match(/youtube\.com\/c\/([\w.\-]+)/))) return call("channels", { part: parts, forHandle: "@" + m[1] });
  throw new YtApiError(400, "invalid_channel", "Send a channel link like youtube.com/@name or youtube.com/channel/UC…");
}

export async function channelVideos({ channel, pageToken, max = 24 }) {
  const c = (await resolveChannel(channel)).items?.[0];
  if (!c) throw new YtApiError(404, "channel_not_found", "Channel not found.");
  const uploads = c.contentDetails?.relatedPlaylists?.uploads;
  const params = { part: "contentDetails", playlistId: uploads, maxResults: Math.min(50, Math.max(1, max)) };
  if (pageToken) params.pageToken = pageToken;
  const p = await call("playlistItems", params);
  const ids = (p.items || []).map((i) => i.contentDetails?.videoId).filter(Boolean);
  return {
    channel: {
      id: c.id, title: c.snippet?.title, handle: c.snippet?.customUrl || null,
      thumbnail: bestThumb(c.snippet?.thumbnails),
      subscribers: c.statistics?.hiddenSubscriberCount ? null : Number(c.statistics?.subscriberCount ?? 0),
      video_count: Number(c.statistics?.videoCount ?? 0),
    },
    items: await videosByIds(ids),
    next_page_token: p.nextPageToken || null,
  };
}

/** /info shape built from the API (no yt-dlp call). Qualities are estimated from hd/sd. */
export async function infoFromApi(videoId, maxMinutes) {
  const [v] = await videosByIds([videoId]);
  if (!v) throw new YtApiError(404, "unavailable", "This video is unavailable.");
  const top = v.definition === "hd" ? 1080 : 480;
  return {
    id: v.id, title: v.title, channel: v.channel, duration: v.duration, views: v.views,
    upload_date: v.published_at?.slice(0, 10).replace(/-/g, "") || null,
    thumbnail: `https://i.ytimg.com/vi/${v.id}/maxresdefault.jpg`, thumbnail_fallback: v.thumbnail,
    is_live: v.is_live, too_long: v.duration > maxMinutes * 60, max_minutes: maxMinutes,
    source: "api",
    options: [
      ...HEIGHTS.filter((h) => h <= top).map((h) => ({ id: `mp4-${h}`, label: `${h}p`, kind: "video", hd: h >= 720 })),
      { id: "mp3", label: "MP3 Audio", kind: "audio", hd: false },
      { id: "m4a", label: "M4A Audio", kind: "audio", hd: false },
    ],
  };
}
