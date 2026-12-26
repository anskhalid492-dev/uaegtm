// One call shape for every Admin → Blog change (POST /api/admin/blog, same-origin).
export type BlogResult = { ok: true; data: Record<string, unknown> } | { ok: false; status: number; error: string; data: Record<string, unknown> };

export async function blogPost(body: Record<string, unknown>): Promise<BlogResult> {
  try {
    const r = await fetch("/api/admin/blog", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    const d = (await r.json().catch(() => ({}))) as Record<string, unknown>;
    return r.ok ? { ok: true, data: d } : { ok: false, status: r.status, error: typeof d.error === "string" ? d.error : "That didn't work. Try again.", data: d };
  } catch {
    return { ok: false, status: 0, error: "Couldn't reach the server. Check your connection and try again.", data: {} };
  }
}

/** Multipart upload (new image, or new bytes for an existing one with `replace`). */
export async function uploadImage(file: File, opts: { alt?: string; replace?: string } = {}): Promise<BlogResult> {
  const f = new FormData();
  f.set("file", file);
  if (opts.alt) f.set("alt", opts.alt);
  if (opts.replace) f.set("replace", opts.replace);
  try {
    const r = await fetch("/api/admin/blog/media", { method: "POST", body: f });
    const d = (await r.json().catch(() => ({}))) as Record<string, unknown>;
    return r.ok ? { ok: true, data: d } : { ok: false, status: r.status, error: typeof d.error === "string" ? d.error : "The upload didn't work.", data: d };
  } catch {
    return { ok: false, status: 0, error: "Couldn't reach the server. Check your connection and try again.", data: {} };
  }
}
