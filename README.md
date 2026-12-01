# TubeField — YouTube downloader (Next.js)

Paste a YouTube video link, a channel link, or a search term, then download MP4 (144p–4K), MP3 or M4A.
It's one Next.js 16 app: the website plus a REST API at `/api/v1`. Downloads run through yt-dlp and ffmpeg. YouTube Data API search is optional.

```
app/
  page.js, Downloader.js     website (paste/search, result card, progress, channel grid)
  dmca/, terms/              legal pages
  api/v1/…                   REST API route handlers
lib/
  ytdlp.js                   runs yt-dlp, parses info, builds download args
  jobs.js                    in-memory download queue + auto cleanup
  youtube-api.js             search / channel / fast info (YouTube Data API v3)
  http.js                    CORS, API keys, rate limit, JSON errors
Dockerfile, docker-start.sh  Render runtime (Node 22 + yt-dlp + ffmpeg)
render.yaml                  Render Blueprint
test-key.js                  checks your YouTube API key
```

---

## Deploy on Render

Render's normal Node runtime has no yt-dlp or ffmpeg, so this deploys as a **Docker** service. The Dockerfile installs both.

1. **Push to GitHub**
   ```bash
   git init && git add . && git commit -m "TubeField"
   git branch -M main
   git remote add origin https://github.com/<you>/tubefield.git
   git push -u origin main
   ```
2. **Render → New → Blueprint** → pick the repo. Render reads `render.yaml`.
   (Or **New → Web Service** → repo → Language: **Docker** → Health check path `/api/v1/health`.)
3. When it asks for env values, fill in:
   - `CONTACT_EMAIL`: your DMCA contact email
   - `YT_API_KEY`: your YouTube Data API key (optional, turns on search and channels)
   - Leave `API_KEYS`, `YTDLP_PROXY` and `BLOCKED_VIDEO_IDS` empty for now
4. Wait for the first build (about 3–5 min). Open `https://<name>.onrender.com/api/v1/health`. It should show `"ok": true` and a yt-dlp version.
5. Paste a YouTube link on the homepage and download 720p and MP3.
6. Custom domain: **Settings → Custom Domains** → add your domain → set the DNS record Render shows. SSL is automatic.

### Which plan
| Plan | OK for |
|---|---|
| Free | Testing only. Sleeps after 15 min idle (first visit takes ~1 min) and has very little CPU, so MP3 conversion is slow |
| Starter ($7/mo) | Small public site, 2 downloads at a time |
| Standard+ | More traffic. Raise `MAX_CONCURRENT` to 3–4 |

Keep **one instance**. Jobs live in memory, so with 2+ instances a job started on one can't be polled on the other.

---

## ⚠️ If downloads fail with "YouTube is blocking this server"

Render runs on datacenter IPs, and YouTube often answers those with "Sign in to confirm you're not a bot". Fix it like this:

**Option A — cookies (free):**
1. Make a **new throwaway Google account** (never your main one: it can get flagged).
2. Log in to YouTube with it in Chrome. Install the "Get cookies.txt LOCALLY" extension and export youtube.com cookies.
3. In Render: **Environment → Secret Files → Add**, filename `cookies.txt`, paste the contents. It's mounted at `/etc/secrets/cookies.txt`, which the app already reads.
4. Redeploy. Re-export the cookies if downloads start failing again (usually every few weeks).

**Option B — residential proxy (paid, most reliable):** set `YTDLP_PROXY=http://user:pass@host:port`. Webshare, IPRoyal or Smartproxy all work.

You can use both together.

---

## Run locally (Windows)

```powershell
winget install OpenJS.NodeJS.LTS Gyan.FFmpeg Python.Python.3.12
pip install -U "yt-dlp[default]"
npm install
copy .env.example .env.local
npm run dev
```
Open http://localhost:3000. If yt-dlp isn't found, set `YTDLP_PATH` in `.env.local` to its full path.

---

## REST API (`/api/v1`)

All errors use one shape: `{ "error": { "code": "…", "message": "…" } }`

| Method | Path | What it does |
|---|---|---|
| GET | `/health` | `{ ok, yt_dlp, youtube_api, queue, running, max_concurrent }` |
| GET/POST | `/info?url=` | Title, channel, duration, views, thumbnail, `options[]` (formats). Add `&source=ytdlp` for the exact quality list |
| POST | `/jobs` `{url, format}` | Starts a download → `202 {job_id, status, position}` |
| GET | `/jobs/:id` | `status` (`queued`/`downloading`/`processing`/`done`/`error`/`cancelled`), `progress`, `speed`, `eta`, `file_url` |
| GET | `/jobs/:id/file` | The file (deleted `FILE_TTL_MIN` after it finishes) |
| DELETE | `/jobs/:id` | Cancel or delete |
| GET | `/download?url=&format=` | One-shot: waits, then sends the file (use `/jobs` for long videos) |
| GET | `/search?q=` | YouTube search. Options: `max`, `order`, `duration`, `page_token` (needs `YT_API_KEY`) |
| GET | `/channel?url=` | Channel info + latest uploads. Accepts `@handle` or `/channel/UC…` links (needs `YT_API_KEY`) |

Formats: `mp4-2160` `mp4-1440` `mp4-1080` `mp4-720` `mp4-480` `mp4-360` `mp4-240` `mp4-144` `mp3` `m4a`.
MP4 prefers H.264 + AAC (plays on every phone and on WhatsApp) up to 1080p. 2K and 4K use VP9/AV1, since YouTube has no H.264 at those sizes.

Error codes: `invalid_url`, `invalid_format`, `bad_json`, `unauthorized`, `rate_limited`, `private`, `members_only`, `age_restricted`, `live`, `geo_blocked`, `too_large`, `too_long`, `unavailable`, `blocked`, `network_error`, `timeout`, `blocked_by_owner`, `not_found`, `not_ready`, `quota_exceeded`, `api_not_configured`, `failed`.

**Using it from another app:**
```js
const API = "https://yourdomain.com/api/v1";
const h = { "Content-Type": "application/json", "x-api-key": "YOUR_KEY" }; // only if API_KEYS is set

let job = await (await fetch(`${API}/jobs`, { method: "POST", headers: h,
  body: JSON.stringify({ url: "https://youtu.be/dQw4w9WgXcQ", format: "mp4-720" }) })).json();
while (!["done", "error", "cancelled"].includes(job.status)) {
  await new Promise(r => setTimeout(r, 2000));
  job = await (await fetch(`${API}/jobs/${job.job_id}`, { headers: h })).json();
}
console.log(job.status === "done" ? API.replace("/api/v1", "") + job.file_url : job.error);
```

---

## Settings
| Variable | Default | Meaning |
|---|---|---|
| `MAX_DURATION_MIN` | 180 | Longest video allowed (minutes) |
| `MAX_CONCURRENT` | 2 | Downloads at once (the rest queue) |
| `RATE_LIMIT_PER_MIN` | 30 | Requests per IP per minute (status polling isn't counted) |
| `FILE_TTL_MIN` | 30 | Minutes a finished file stays available |
| `MAX_FILESIZE` | 5G | Biggest file allowed |
| `JOB_TIMEOUT_MIN` | 60 | Minutes one download may run before it is stopped |
| `YT_API_KEY` | – | Turns on search, channels and fast info |
| `API_KEYS` | – | Comma-separated keys for outside apps. Empty means open |
| `ALLOW_WEB` | true | Your own website works without a key |
| `CORS_ORIGINS` | * | Allowed origins |
| `CONTACT_EMAIL` | – | Shown on the DMCA page |
| `BLOCKED_VIDEO_IDS` | – | Video IDs to refuse (DMCA takedowns) |
| `YTDLP_PROXY` | – | Proxy for yt-dlp |
| `YTDLP_COOKIES` | /etc/secrets/cookies.txt | Cookies file (Render secret file) |
| `YTDLP_PATH` | yt-dlp | yt-dlp binary |
| `YTDLP_JS_RUNTIME` | node | JS runtime yt-dlp uses to read YouTube (node is in the image) |

## Upkeep
- yt-dlp updates itself on every restart. If downloads break after a YouTube change, do **Manual Deploy → Clear build cache & deploy** on Render.
- Watch Render **Logs** for `[yt-dlp]` lines. They show the real reason a download failed.
- YouTube API key: use a separate Google Cloud project, restrict it to YouTube Data API v3. Free quota is 10,000 units/day (1 search = 100).
- Google AdSense usually rejects downloader sites. Use other ad networks.
