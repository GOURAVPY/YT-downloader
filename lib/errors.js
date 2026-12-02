export class ApiError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

/** Turn yt-dlp stderr into a clear error for users. */
export function ytdlpError(stderr = "") {
  const s = stderr.toLowerCase();
  // "failed to extract any player response" is what YouTube's block of server IPs often looks like
  if (s.includes("sign in to confirm") || s.includes("not a bot") || s.includes("failed to extract any player response"))
    return new ApiError(503, "blocked", "YouTube is blocking this server right now. Try again later.");
  if (s.includes("private video")) return new ApiError(422, "private", "This video is private.");
  if (s.includes("members-only") || s.includes("join this channel"))
    return new ApiError(422, "members_only", "This video is for channel members only.");
  if (s.includes("age") && (s.includes("restrict") || s.includes("confirm your age")))
    return new ApiError(422, "age_restricted", "This video is age-restricted.");
  if (s.includes("is live") || s.includes("live event") || s.includes("premieres in"))
    return new ApiError(422, "live", "Live streams and premieres can't be downloaded yet.");
  if (s.includes("not available in your country") || s.includes("geo"))
    return new ApiError(422, "geo_blocked", "This video isn't available in the server's region.");
  if (s.includes("file is larger than max-filesize"))
    return new ApiError(413, "too_large", "This file is too big. Try a lower quality.");
  if (s.includes("unable to connect") || s.includes("timed out") || s.includes("connection reset") || s.includes("unable to download api page"))
    return new ApiError(502, "network_error", "The server couldn't reach YouTube. Please try again.");
  if (s.includes("http error 429") || s.includes("too many requests"))
    return new ApiError(503, "blocked", "YouTube is limiting this server right now. Try again in a few minutes.");
  if (s.includes("unavailable") || s.includes("does not exist"))
    return new ApiError(404, "unavailable", "This video is unavailable.");
  const e = new ApiError(422, "failed", "Couldn't process this video. Check the link and try again.");
  // last yt-dlp error line for debugging (API only, not shown on the page); hide any user:pass@ in URLs
  const last = stderr.split("\n").map((l) => l.trim()).filter((l) => /error/i.test(l)).pop() || "";
  e.detail = last.replace(/\/\/[^@\s/]+@/g, "//***@").slice(0, 300) || null;
  return e;
}
