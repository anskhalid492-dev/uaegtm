// Public Blog endpoint (C-141): the view count (POST, same-origin). Only published articles; nothing when the
// Blog is off. No cookies, no addresses stored: a salted hash only keys the hourly KV cap that stops flooding.
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { isSameOrigin } from "@/lib/admin/auth/verify";
import { countView, getSettings } from "@/lib/blog/service";
import type { Db } from "@/lib/db/types";
import { uaeDay, voterHash } from "@/lib/help/service";
import { clientIp, json, readJson } from "@/lib/http";

type KV = { get(k: string): Promise<string | null>; put(k: string, v: string, o?: { expirationTtl?: number }): Promise<void> };
const HOURLY_POSTS = 60;

export async function POST(request: Request) {
  if (!isSameOrigin(request.headers)) return json({ error: "forbidden" }, 403);
  const { env } = await getCloudflareContext({ async: true });
  const e = env as unknown as { DB?: Db; KV?: KV };
  if (!e.DB || !(await getSettings(e.DB)).open) return json({ error: "not_found" }, 404);
  const b = (await readJson(request, 512)) as { action?: unknown; slug?: unknown } | undefined;
  const slug = typeof b?.slug === "string" && /^[a-z0-9-]{2,100}$/.test(b.slug) ? b.slug : null;
  if (!b || !slug || b.action !== "view") return json({ error: "invalid" }, 400);
  if (e.KV) {
    const who = await voterHash(["blog", clientIp(request) ?? "unknown", request.headers.get("user-agent")?.slice(0, 200) ?? "", uaeDay()]);
    const key = `blog:views:${who}:${new Date().toISOString().slice(0, 13)}`;
    const n = Number((await e.KV.get(key)) ?? 0) || 0;
    if (n >= HOURLY_POSTS) return json({ error: "rate_limited" }, 429);
    await e.KV.put(key, String(n + 1), { expirationTtl: 3700 });
  }
  await countView(e.DB, slug);
  return json({ ok: true });
}
