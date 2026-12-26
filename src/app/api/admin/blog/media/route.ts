// Admin → Blog → Media upload (multipart: "file", optional "alt", optional "replace" = the id of an image to
// replace). PNG, JPEG, WebP or GIF up to 5 MB, checked by its bytes (never the name or the browser's type), with
// its pixel size read from the file. Stored in private R2 under blog/<id>/<version>.
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { requireAdminApi } from "@/lib/admin/guard";
import { addMedia, MAX_IMAGE_BYTES, replaceMedia } from "@/lib/blog/service";
import { getCoreDb } from "@/lib/db/core";
import { json } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const a = await requireAdminApi(request);
  if (!a.ok) return a.response;
  if (Number(request.headers.get("content-length") ?? "0") > MAX_IMAGE_BYTES + 64_000) return json({ error: "Images can be up to 5 MB." }, 413);
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return json({ error: "Couldn't read the upload." }, 400);
  }
  const file = form.get("file");
  if (!(file instanceof File)) return json({ error: "Choose an image to upload." }, 400);
  const { env } = await getCloudflareContext({ async: true });
  const bucket = (env as unknown as { FILES: R2Bucket }).FILES;
  const put = async (key: string, bytes: Uint8Array, mime: string) => void (await bucket.put(key, bytes, { httpMetadata: { contentType: mime } }));
  const bytes = new Uint8Array(await file.arrayBuffer());
  const core = await getCoreDb();
  const replace = form.get("replace");
  if (typeof replace === "string" && replace) {
    const r = await replaceMedia(core, put, (k) => bucket.delete(k), a.email, replace, bytes);
    return r.ok ? json({ ok: true, id: replace }) : json({ error: r.error }, r.status);
  }
  const r = await addMedia(core, put, a.email, bytes, file.name, typeof form.get("alt") === "string" ? String(form.get("alt")) : "");
  return r.ok ? json({ ok: true, media: r.media }) : json({ error: r.error }, r.status);
}
