// Test a YouTube Data API key and show what it returns.
// Usage:  node test-key.js YOUR_API_KEY
// Uses about 103 quota units of your 10,000/day (1 search = 100).

const KEY = process.argv[2] || process.env.YT_API_KEY;
const BASE = process.env.YT_API_BASE || "https://www.googleapis.com/youtube/v3";
if (!KEY) { console.log("Usage: node test-key.js YOUR_API_KEY"); process.exit(1); }

const fmt = (n) => Number(n || 0).toLocaleString("en-IN");
async function call(name, endpoint, params) {
  const r = await fetch(`${BASE}/${endpoint}?${new URLSearchParams({ ...params, key: KEY })}`);
  const d = await r.json().catch(() => ({}));
  if (!r.ok) {
    const e = d.error || {};
    console.log(`\n✗ ${name}: HTTP ${r.status} — ${e.errors?.[0]?.reason || ""} ${e.message || ""}`);
    if (r.status === 403 && /not been used|disabled/i.test(e.message)) console.log("  → Enable 'YouTube Data API v3' for this key's project in Google Cloud Console.");
    if (/referer|ip address|blocked/i.test(e.message || "")) console.log("  → The key has restrictions that block this computer. Add this PC's IP or remove the restriction for testing.");
    if (/keyInvalid|API key not valid/i.test(JSON.stringify(e))) console.log("  → The key is wrong or deleted.");
    return null;
  }
  console.log(`\n✓ ${name} works`);
  return d;
}

(async () => {
  console.log("Testing key", KEY.slice(0, 8) + "…" + KEY.slice(-4));

  // 1. Video details (1 unit)
  const v = await call("Video details  (videos.list, 1 unit)", "videos", { part: "snippet,contentDetails,statistics", id: "dQw4w9WgXcQ" });
  const x = v?.items?.[0];
  if (x) {
    console.log(`  Title:     ${x.snippet.title}`);
    console.log(`  Channel:   ${x.snippet.channelTitle}`);
    console.log(`  Duration:  ${x.contentDetails.duration}   Quality: ${x.contentDetails.definition.toUpperCase()}`);
    console.log(`  Views:     ${fmt(x.statistics.viewCount)}   Likes: ${fmt(x.statistics.likeCount)}`);
    console.log(`  Thumbnail: ${(x.snippet.thumbnails.maxres || x.snippet.thumbnails.high).url}`);
    console.log("  Video file / download link: NOT included (the API never gives one)");
  }

  // 2. Channel info (1 unit)
  const c = await call("Channel info   (channels.list, 1 unit)", "channels", { part: "snippet,statistics,contentDetails", forHandle: "@MrBeast" });
  const ch = c?.items?.[0];
  if (ch) {
    console.log(`  Channel:   ${ch.snippet.title}  (${ch.snippet.customUrl})`);
    console.log(`  Subs:      ${fmt(ch.statistics.subscriberCount)}   Videos: ${fmt(ch.statistics.videoCount)}`);
    console.log(`  Uploads playlist: ${ch.contentDetails.relatedPlaylists.uploads}`);
  }

  // 3. Latest uploads of that channel (1 unit)
  if (ch) {
    const p = await call("Channel videos (playlistItems.list, 1 unit)", "playlistItems", { part: "snippet", playlistId: ch.contentDetails.relatedPlaylists.uploads, maxResults: 3 });
    p?.items?.forEach((i, n) => console.log(`  ${n + 1}. ${i.snippet?.title}`));
  }

  // 4. Search (100 units)
  const s = await call("Search         (search.list, 100 units)", "search", { part: "snippet", q: "AI tools 2026", type: "video", maxResults: 5 });
  s?.items?.forEach((i, n) => console.log(`  ${n + 1}. ${i.snippet?.title}  —  ${i.snippet?.channelTitle}`));
  if (s) console.log(`  About ${fmt(s.pageInfo?.totalResults)} results. Next page token: ${s.nextPageToken}`);

  console.log("\nDone. This test used ~103 of your 10,000 free daily units.");
})();
