// One call shape for every Admin → SEO change (POST /api/admin/seo, same-origin).
export type SeoResult = { ok: true; data: Record<string, unknown> } | { ok: false; error: string };
export async function seoPost(body: Record<string, unknown>): Promise<SeoResult> {
  try {
    const r = await fetch("/api/admin/seo", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    const d = (await r.json().catch(() => ({}))) as Record<string, unknown>;
    return r.ok ? { ok: true, data: d } : { ok: false, error: typeof d.error === "string" ? d.error : "That didn't work. Try again." };
  } catch {
    return { ok: false, error: "Couldn't reach the server. Check your connection and try again." };
  }
}
