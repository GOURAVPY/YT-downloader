import { config } from "./config.js";
import { ApiError } from "./errors.js";

const g = globalThis;
g.__tfHits ??= new Map();

function corsHeaders(req) {
  const origin = req.headers.get("origin");
  let allow = "*";
  if (config.corsOrigins !== "*") {
    const list = config.corsOrigins.split(",").map((s) => s.trim());
    allow = origin && list.includes(origin) ? origin : list[0];
  }
  return {
    "Access-Control-Allow-Origin": allow,
    "Access-Control-Allow-Methods": "GET,POST,DELETE,OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, x-api-key, Authorization",
    "Access-Control-Expose-Headers": "Content-Disposition, Content-Length",
    Vary: "Origin",
  };
}

export const clientIp = (req) =>
  (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || req.headers.get("x-real-ip") || "local";

function rateLimit(req) {
  const ip = clientIp(req);
  const now = Date.now();
  const arr = (g.__tfHits.get(ip) || []).filter((t) => now - t < 60000);
  if (arr.length >= config.rateLimitPerMin) throw new ApiError(429, "rate_limited", "Too many requests. Wait a minute.");
  arr.push(now);
  g.__tfHits.set(ip, arr);
  if (g.__tfHits.size > 5000) g.__tfHits.clear();
}

function checkKey(req) {
  if (!config.apiKeys.length) return;
  const url = new URL(req.url);
  const key =
    req.headers.get("x-api-key") ||
    (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "") ||
    url.searchParams.get("api_key");
  if (key && config.apiKeys.includes(key)) return;
  if (config.allowWeb) {
    // requests coming from this site's own pages
    const src = req.headers.get("origin") || req.headers.get("referer") || "";
    const host = req.headers.get("x-forwarded-host") || req.headers.get("host");
    try { if (src && new URL(src).host === host) return; } catch {}
  }
  throw new ApiError(401, "unauthorized", "Missing or invalid API key (send header x-api-key).");
}

export function json(req, body, status = 200, extra = {}) {
  return Response.json(body, { status, headers: { ...corsHeaders(req), "Cache-Control": "no-store", ...extra } });
}

export function errorResponse(req, err) {
  const e = err instanceof ApiError ? err : new ApiError(500, "server_error", "Something went wrong.");
  if (!(err instanceof ApiError)) console.error(err);
  return json(req, { error: { code: e.code, message: e.message } }, e.status);
}

/** Wrap a route handler with CORS, auth, rate limit and error handling. */
export function handler(fn, { auth = true, limit = true } = {}) {
  return async (req, ctx) => {
    try {
      if (limit) rateLimit(req);
      if (auth) checkKey(req);
      const res = await fn(req, ctx);
      if (res instanceof Response) {
        for (const [k, v] of Object.entries(corsHeaders(req))) if (!res.headers.has(k)) res.headers.set(k, v);
        return res;
      }
      return json(req, res);
    } catch (err) {
      return errorResponse(req, err);
    }
  };
}

export const options = (req) => new Response(null, { status: 204, headers: corsHeaders(req) });

export async function readBody(req) {
  if (req.method !== "POST") return {};
  try { return await req.json(); } catch { throw new ApiError(400, "bad_json", "Body must be valid JSON."); }
}

/** RFC 6266 filename header that keeps Hindi/emoji titles intact. */
export function contentDisposition(name) {
  const ascii = name.replace(/[^\x20-\x7e]/g, "_").replace(/"/g, "'");
  return `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(name)}`;
}
