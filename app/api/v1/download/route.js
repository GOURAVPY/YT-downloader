import { handler, options } from "@/lib/http";
import { ApiError } from "@/lib/errors";
import { checkUrl, checkFormat } from "@/lib/ytdlp";
import { createJob, waitForJob, deleteJob } from "@/lib/jobs";
import { fileResponse } from "@/lib/send-file";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// one-shot: waits for the file, then sends it. Prefer /jobs for long videos.
export const GET = handler(async (req) => {
  const q = new URL(req.url).searchParams;
  const url = checkUrl(q.get("url"));
  const format = checkFormat(q.get("format") || "mp4-720");
  const j = await waitForJob(await createJob(url, format));
  if (j.status !== "done") throw j.error || new ApiError(504, "timeout", "Download took too long.");
  return fileResponse(j.file, j.filename, j.size, () => deleteJob(j.id).catch(() => {}));
});
export const OPTIONS = options;
