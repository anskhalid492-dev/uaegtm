// Press uploads (C-144), multipart: "file", "kind" (or "replace" = item id, with "version"; "thumb" = 1 for a
// video thumbnail) and optional "meta" (JSON). Checked by the file's bytes, stored in private R2 under press/.
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { requireAdminApi } from "@/lib/admin/guard";
import { getCoreDb } from "@/lib/db/core";
import { json } from "@/lib/http";
import { KINDS, MAX_UPLOAD, type Kind } from "@/lib/press/files";
import { addUpload, replaceFile } from "@/lib/press/service";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const a = await requireAdminApi(request);
  if (!a.ok) return a.response;
  if (Number(request.headers.get("content-length") ?? "0") > MAX_UPLOAD + 64_000) return json({ error: "That file is too large." }, 413);
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return json({ error: "Couldn't read the upload." }, 400);
  }
  const file = form.get("file");
  if (!(file instanceof File)) return json({ error: "Choose a file to upload." }, 400);
  const { env } = await getCloudflareContext({ async: true });
  const bucket = (env as unknown as { FILES: R2Bucket }).FILES;
  const put = async (key: string, bytes: Uint8Array, contentType: string) => void (await bucket.put(key, bytes, { httpMetadata: { contentType } }));
  const bytes = new Uint8Array(await file.arrayBuffer());
  const core = await getCoreDb();
  const replace = form.get("replace");
  if (typeof replace === "string" && replace) {
    const r = await replaceFile(core, put, (k) => bucket.delete(k), a.email, replace, Number(form.get("version")), bytes, file.name, form.get("thumb") === "1");
    return r.ok ? json(r) : json({ error: r.error }, r.status);
  }
  const kind = String(form.get("kind") ?? "") as Kind;
  if (!KINDS.includes(kind)) return json({ error: "Choose what kind of file this is." }, 400);
  let meta: unknown = {};
  try {
    meta = JSON.parse(String(form.get("meta") ?? "{}"));
  } catch {
    return json({ error: "Couldn't read the file details." }, 400);
  }
  const r = await addUpload(core, put, a.email, kind, bytes, file.name, meta);
  return r.ok ? json(r) : json({ error: r.error }, r.status);
}
