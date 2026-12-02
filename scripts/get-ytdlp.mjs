// Downloads the standalone yt-dlp binary into ./bin on Linux servers (like a Render Node service),
// so downloads work without Python. Skips Windows/macOS and never fails the build.
import fs from "node:fs";
import path from "node:path";

const URL = "https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp_linux";
const out = path.join(process.cwd(), "bin", "yt-dlp");

if (process.platform !== "linux") process.exit(0);
try {
  const r = await fetch(URL, { signal: AbortSignal.timeout(120000) });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, Buffer.from(await r.arrayBuffer()), { mode: 0o755 });
  console.log(`[get-ytdlp] saved ${out}`);
} catch (e) {
  console.warn(`[get-ytdlp] could not download yt-dlp (${e.message}); using the system one if present`);
}
