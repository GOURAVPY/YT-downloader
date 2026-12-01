import { json } from "@/lib/http";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const notFound = (req) => json(req, { error: { code: "not_found", message: "Endpoint not found." } }, 404);
export { notFound as GET, notFound as POST, notFound as DELETE };
