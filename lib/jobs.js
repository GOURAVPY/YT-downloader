import { randomUUID } from "node:crypto";
import fsp from "node:fs/promises";
import path from "node:path";
import { config } from "./config.js";
import { ApiError } from "./errors.js";
import { run, downloadArgs, getInfo, videoIdOf, canonicalUrl } from "./ytdlp.js";
import * as yt from "./youtube-api.js";

// one store per server process (survives hot reloads in dev)
const g = globalThis;
g.__tfJobs ??= { jobs: new Map(), queue: [], running: 0, sweeper: null };
const S = g.__tfJobs;

export const stats = () => ({ queue: S.queue.length, running: S.running, max_concurrent: config.maxConcurrent });

const safeName = (t) =>
  String(t || "video").replace(/[\\/:*?"<>|\r\n\t]+/g, "").replace(/\s+/g, " ").trim().slice(0, 120) || "video";

export function publicJob(j) {
  return {
    job_id: j.id,
    status: j.status,
    format: j.format,
    url: j.url,
    title: j.title,
    progress: j.progress,
    speed: j.speed || null,
    eta: j.eta || null,
    position: j.status === "queued" ? S.queue.indexOf(j) + 1 : null,
    error: j.error ? { code: j.error.code, message: j.error.message, detail: j.error.detail || null } : null,
    file_url: j.status === "done" ? `/api/v1/jobs/${j.id}/file` : null,
    filename: j.filename || null,
    size: j.size || null,
    created_at: new Date(j.createdAt).toISOString(),
    expires_at: j.doneAt ? new Date(j.doneAt + config.fileTtlMin * 60000).toISOString() : null,
  };
}

function pump() {
  while (S.running < config.maxConcurrent && S.queue.length) {
    const j = S.queue.shift();
    if (j.status !== "queued") continue;
    S.running++;
    runJob(j).finally(() => {
      S.running--;
      pump();
    });
  }
}

async function runJob(j) {
  j.status = "downloading";
  await fsp.mkdir(config.workDir, { recursive: true });
  j.dir = await fsp.mkdtemp(path.join(config.workDir, "job_"));
  try {
    await run(downloadArgs(j.format, j.dir).concat(canonicalUrl(j.url)), {
      timeoutMs: config.jobTimeoutMin * 60000,
      onSpawn: (p) => (j.proc = p),
      onLine: (line) => {
        const m = line.match(/^PROG\s+([\d.]+)%\s+(\S+)\s+(\S+)/);
        if (m) {
          // video and audio download one after another; keep the bar moving forward
          const pct = Number(m[1]);
          j.progress = Math.max(j.progress, Math.min(99, pct));
          j.speed = m[2];
          j.eta = m[3];
        } else if (/\[(Merger|ExtractAudio|FixupM4a|VideoConvertor)\]/.test(line)) {
          j.status = "processing";
        }
      },
    });
    const files = (await fsp.readdir(j.dir)).filter((f) => !/\.(part|ytdl|temp)$/.test(f) && f !== "cookies.txt");
    if (!files.length) throw new ApiError(500, "no_file", "Download finished but no file was produced.");
    const sized = await Promise.all(files.map(async (f) => ({ f, s: (await fsp.stat(path.join(j.dir, f))).size })));
    const best = sized.sort((a, b) => b.s - a.s)[0];
    const label = j.format.startsWith("mp4-") ? `${j.format.slice(4)}p` : j.format.toUpperCase();
    j.file = path.join(j.dir, best.f);
    j.size = best.s;
    j.filename = `${safeName(j.title)} [${label}]${path.extname(best.f)}`;
    j.status = "done";
    j.progress = 100;
  } catch (e) {
    j.status = j.status === "cancelled" ? "cancelled" : "error";
    j.error = e instanceof ApiError ? e : new ApiError(500, "failed", "Download failed.");
    await fsp.rm(j.dir, { recursive: true, force: true }).catch(() => {});
  } finally {
    j.proc = null;
    j.doneAt = Date.now();
  }
}

export async function createJob(url, format) {
  let info = null;
  if (yt.apiEnabled()) {
    try { info = await yt.infoFromApi(videoIdOf(url), config.maxDurationMin); } catch {}
  }
  if (!info) {
    const d = await getInfo(url);
    info = { title: d.title, duration: d.duration || 0, is_live: !!d.is_live };
  }
  if (info.is_live) throw new ApiError(422, "live", "Live streams can't be downloaded while live.");
  if ((info.duration || 0) > config.maxDurationMin * 60)
    throw new ApiError(422, "too_long", `Videos longer than ${config.maxDurationMin} minutes aren't supported.`);

  const j = { id: randomUUID(), url, format, title: info.title, status: "queued", progress: 0, createdAt: Date.now() };
  S.jobs.set(j.id, j);
  S.queue.push(j);
  startSweeper();
  pump();
  return j;
}

export function getJob(id) {
  const j = S.jobs.get(id);
  if (!j) throw new ApiError(404, "not_found", "Job not found or expired.");
  return j;
}

export async function deleteJob(id) {
  const j = getJob(id);
  if (j.status === "queued") {
    j.status = "cancelled";
    S.queue.splice(S.queue.indexOf(j), 1);
  }
  if (j.proc) {
    j.status = "cancelled";
    j.proc.kill("SIGTERM");
  }
  if (j.dir) await fsp.rm(j.dir, { recursive: true, force: true }).catch(() => {});
  S.jobs.delete(j.id);
}

export function waitForJob(j, timeoutMs = config.jobTimeoutMin * 60000) {
  return new Promise((resolve) => {
    const start = Date.now();
    const t = setInterval(() => {
      if (["done", "error", "cancelled"].includes(j.status) || Date.now() - start > timeoutMs) {
        clearInterval(t);
        resolve(j);
      }
    }, 500);
  });
}

function startSweeper() {
  if (S.sweeper) return;
  S.sweeper = setInterval(async () => {
    const now = Date.now();
    for (const [id, j] of S.jobs) {
      if (j.doneAt && now - j.doneAt > config.fileTtlMin * 60000) {
        if (j.dir) await fsp.rm(j.dir, { recursive: true, force: true }).catch(() => {});
        S.jobs.delete(id);
      }
    }
  }, 60000);
  S.sweeper.unref?.();
}
