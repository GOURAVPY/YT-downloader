import { handler, options } from "@/lib/http";
import { getJob, publicJob, deleteJob } from "@/lib/jobs";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// polling is frequent, so it doesn't count toward the rate limit
export const GET = handler(async (_req, { params }) => publicJob(getJob((await params).id)), { limit: false });
export const DELETE = handler(async (_req, { params }) => {
  await deleteJob((await params).id);
  return new Response(null, { status: 204 });
});
export const OPTIONS = options;
