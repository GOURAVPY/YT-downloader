import { handler, options } from "@/lib/http";
import { ApiError } from "@/lib/errors";
import { getJob } from "@/lib/jobs";
import { fileResponse } from "@/lib/send-file";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = handler(async (_req, { params }) => {
  const j = getJob((await params).id);
  if (j.status !== "done") throw new ApiError(409, "not_ready", `Job is ${j.status}.`);
  return fileResponse(j.file, j.filename, j.size);
}, { limit: false });
export const OPTIONS = options;
