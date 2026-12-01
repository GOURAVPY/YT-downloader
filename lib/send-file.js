import fs from "node:fs";
import { Readable } from "node:stream";
import { contentDisposition } from "./http.js";

const MIME = { ".mp3": "audio/mpeg", ".m4a": "audio/mp4", ".mp4": "video/mp4", ".webm": "video/webm" };

export function fileResponse(file, filename, size, onDone) {
  const ext = (file.match(/\.[^.]+$/) || [""])[0];
  const stream = fs.createReadStream(file);
  if (onDone) { stream.on("close", onDone); }
  return new Response(Readable.toWeb(stream), {
    headers: {
      "Content-Type": MIME[ext] || "application/octet-stream",
      "Content-Length": String(size),
      "Content-Disposition": contentDisposition(filename),
      "Cache-Control": "no-store",
    },
  });
}
