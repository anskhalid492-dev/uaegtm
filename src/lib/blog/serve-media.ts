// Streams a blog image from private R2 (public route and the admin preview route share it).
import type { Db } from "@/lib/db/types";
import { mediaKey } from "./service";

export async function serveMedia(db: Db, files: R2Bucket, id: string, v: string | null) {
  const m = await mediaKey(db, id);
  if (!m) return new Response(null, { status: 404 });
  const obj = await files.get(m.r2_key);
  if (!obj) return new Response(null, { status: 404 });
  return new Response(obj.body, {
    headers: {
      "Content-Type": m.content_type,
      "Cache-Control": v === String(m.version) ? "public, max-age=31536000, immutable" : "public, max-age=300",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
    },
  });
}
