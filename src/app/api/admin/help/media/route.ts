// Admin → Help Center image upload (multipart, field "file", optional "alt"). PNG, JPEG, WebP or GIF up to 5 MB,
// checked by magic bytes (never by name or the browser's type). Stored in private R2 under help/<id>.
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { requireAdminApi } from "@/lib/admin/guard";
import { getCoreDb } from "@/lib/db/core";
import { addMedia, MAX_MEDIA_BYTES } from "@/lib/help/service";
import { json } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const a = await requireAdminApi(request);
  if (!a.ok) return a.response;
  if (Number(request.headers.get("content-length") ?? "0") > MAX_MEDIA_BYTES + 64_000) return json({ error: "Images can be up to 5 MB." }, 413);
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
  const r = await addMedia(await getCoreDb(), put, a.email, new Uint8Array(await file.arrayBuffer()), typeof form.get("alt") === "string" ? String(form.get("alt")) : "");
  return r.ok ? json({ ok: true, id: r.id, src: `/help/media/${r.id}` }) : json({ error: r.error }, r.status);
}
