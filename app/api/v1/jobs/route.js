import { handler, options, readBody, json } from "@/lib/http";
import { checkUrl, checkFormat } from "@/lib/ytdlp";
import { createJob, publicJob } from "@/lib/jobs";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const POST = handler(async (req) => {
  const body = await readBody(req);
  const url = checkUrl(body.url);
  const format = checkFormat(body.format || "mp4-720");
  const j = await createJob(url, format);
  return json(req, publicJob(j), 202, { Location: `/api/v1/jobs/${j.id}` });
});
export const OPTIONS = options;
