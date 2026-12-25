// Public Help Center endpoint: title suggestions (GET ?suggest=), the helpful vote and the view count (POST).
// Only published articles; nothing when the Help Center is off or private. Votes: same-origin only, one per
// visitor per article per UAE day (database UNIQUE), plus a KV cap per visitor so nobody can flood it.
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { isSameOrigin } from "@/lib/admin/auth/verify";
import type { Db } from "@/lib/db/types";
import { countView, getSettings, isOpen, suggest, uaeDay, vote, voterHash } from "@/lib/help/service";
import { clientIp, json, readJson } from "@/lib/http";

type KV = { get(k: string): Promise<string | null>; put(k: string, v: string, o?: { expirationTtl?: number }): Promise<void> };
const HOURLY_POSTS = 40;

async function ctx() {
  const { env } = await getCloudflareContext({ async: true });
  const e = env as unknown as { DB?: Db; KV?: KV };
  if (!e.DB) return null;
  return isOpen(await getSettings(e.DB)) ? { core: e.DB, kv: e.KV ?? null } : null;
}

export async function GET(request: Request) {
  const c = await ctx();
  if (!c) return json({ error: "not_found" }, 404);
  const q = new URL(request.url).searchParams.get("suggest")?.slice(0, 120) ?? "";
  return json({ suggestions: await suggest(c.core, q) });
}

export async function POST(request: Request) {
  if (!isSameOrigin(request.headers)) return json({ error: "forbidden" }, 403);
  const c = await ctx();
  if (!c) return json({ error: "not_found" }, 404);
  const b = (await readJson(request, 1024)) as { action?: unknown; slug?: unknown; helpful?: unknown } | undefined;
  const slug = typeof b?.slug === "string" && /^[a-z0-9-]{2,120}$/.test(b.slug) ? b.slug : null;
  if (!b || !slug || (b.action !== "vote" && b.action !== "view")) return json({ error: "invalid" }, 400);

  const voter = await voterHash([clientIp(request) ?? "unknown", request.headers.get("user-agent")?.slice(0, 200) ?? "", uaeDay()]);
  if (c.kv) {
    const key = `help:posts:${voter}:${new Date().toISOString().slice(0, 13)}`;
    const n = Number((await c.kv.get(key)) ?? 0) || 0;
    if (n >= HOURLY_POSTS) return json({ error: "rate_limited" }, 429);
    await c.kv.put(key, String(n + 1), { expirationTtl: 3700 });
  }
  if (b.action === "view") {
    await countView(c.core, slug);
    return json({ ok: true });
  }
  if (typeof b.helpful !== "boolean") return json({ error: "invalid" }, 400);
  const r = await vote(c.core, slug, b.helpful, voter);
  return r.ok ? json({ ok: true, counted: r.counted }) : json({ error: "not_found" }, r.status);
}
