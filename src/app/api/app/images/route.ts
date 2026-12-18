// Upload or remove a profile photo (your own) or a workspace logo (owners and admins:
// workspace.update). Same-origin, signed in, launch controls; checked again on the server.
// Files go to private R2 only; the previous file is deleted after the new key is saved.
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { avatarKeyOf, setAvatarKey } from "@/lib/account/preferences";
import { imageKey, MAX_IMAGE_BYTES, sniffImage } from "@/lib/account/images";
import { json } from "@/lib/http";
import { authorize, eventStatement } from "@/lib/workspaces/service";
import { requireCustomerApi } from "@/lib/workspaces/server";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const c = await requireCustomerApi(request);
  if (!c.ok) return c.response;
  const len = Number(request.headers.get("content-length") ?? "0");
  if (len > MAX_IMAGE_BYTES + 64_000) return json({ error: "Choose an image under 1 MB." }, 413);
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return json({ error: "Choose an image to upload." }, 400);
  }
  const kind = form.get("kind");
  const remove = form.get("remove") === "1";
  if (kind !== "avatar" && kind !== "logo") return json({ error: "Unknown image." }, 400);
  const workspaceId = typeof form.get("workspaceId") === "string" ? String(form.get("workspaceId")) : "";
  if (kind === "logo") {
    const a = await authorize(c.core, c.actor, workspaceId, "workspace.update");
    if (!a.ok) return json({ error: a.error }, a.status);
  }

  let key: string | null = null;
  let mime: string | null = null;
  let bytes: Uint8Array | null = null;
  if (!remove) {
    const file = form.get("file");
    if (!(file instanceof File)) return json({ error: "Choose an image to upload." }, 400);
    if (file.size > MAX_IMAGE_BYTES) return json({ error: "Choose an image under 1 MB." }, 413);
    bytes = new Uint8Array(await file.arrayBuffer());
    const type = sniffImage(bytes);
    if (!type) return json({ error: "Use a PNG, JPEG or WebP image." }, 415);
    key = imageKey(kind, kind === "avatar" ? c.actor.userId : workspaceId, type.ext);
    mime = type.mime;
  }

  const { env } = await getCloudflareContext({ async: true });
  const files = (env as unknown as { FILES: R2Bucket }).FILES;
  const previous =
    kind === "avatar" ? await avatarKeyOf(c.core, c.actor.userId) : ((await c.core.prepare("SELECT logo_key FROM workspaces WHERE id = ?").bind(workspaceId).first<{ logo_key: string | null }>())?.logo_key ?? null);
  if (key && bytes && mime) await files.put(key, bytes, { httpMetadata: { contentType: mime } });
  if (kind === "avatar") await setAvatarKey(c.core, c.actor.userId, key);
  else
    await c.core.batch([
      c.core.prepare("UPDATE workspaces SET logo_key = ?, updated_at = ? WHERE id = ?").bind(key, new Date().toISOString(), workspaceId),
      eventStatement(c.core, workspaceId, c.actor.userId, remove ? "workspace.logo_removed" : "workspace.logo_changed", null),
    ]);
  if (previous && previous !== key) await files.delete(previous);
  return json({ ok: true }, 200);
}
