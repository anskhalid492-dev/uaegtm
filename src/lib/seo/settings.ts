// SEO settings (C-142): extra robots.txt rules and the weekly audit switch. The fixed rules (app, admin, API,
// sign-in, search results) always stay; an admin adds to them, never removes them. Blocking the whole site
// ("Disallow: /") needs an explicit confirmation and is refused without it.
import { auditStatement } from "@/lib/audit/log";
import { nowIso, type Db } from "@/lib/db/types";

export const FIXED_DISALLOW = ["/app", "/admin", "/api", "/help/search", "/blog/search", "/sign-in", "/sign-up", "/onboarding", "/invite", "/oauth"] as const;
export type SeoSettings = { disallow: string[]; blockAll: boolean; weeklyAudit: boolean };
export const DEFAULT_SEO: SeoSettings = { disallow: [], blockAll: false, weeklyAudit: true };
const KEY = "seo";

export async function getSeoSettings(core: Db): Promise<SeoSettings> {
  const r = await core.prepare("SELECT value FROM app_settings WHERE key = ?").bind(KEY).first<{ value: string }>();
  if (!r) return DEFAULT_SEO;
  try {
    const v = JSON.parse(r.value) as Partial<SeoSettings>;
    return { disallow: Array.isArray(v.disallow) ? v.disallow.filter((x): x is string => typeof x === "string") : [], blockAll: v.blockAll === true, weeklyAudit: v.weeklyAudit !== false };
  } catch {
    return DEFAULT_SEO;
  }
}

/** Validates robots rules: one path per line, each starting with "/", no wildcards beyond * and $. */
export function cleanRules(text: string): { rules: string[] } | { error: string } {
  const rules: string[] = [];
  for (const raw of text.split("\n")) {
    const l = raw.trim().replace(/^disallow:\s*/i, "");
    if (!l) continue;
    if (!/^\/[\w\-./*$%]*$/.test(l) || l.length > 200) return { error: `"${l.slice(0, 60)}" isn't a valid path rule. Use one path per line, starting with /.` };
    if (l === "/" || l === "/*") return { error: "Blocking the whole site is a separate switch with its own confirmation." };
    if (!rules.includes(l) && !(FIXED_DISALLOW as readonly string[]).includes(l)) rules.push(l);
  }
  return rules.length > 50 ? { error: "Keep it to 50 rules or fewer." } : { rules };
}

export async function saveSeoSettings(core: Db, admin: string, s: SeoSettings, confirmBlockAll: boolean): Promise<{ ok: true } | { ok: false; status: number; error: string }> {
  if (s.blockAll && !confirmBlockAll) return { ok: false, status: 400, error: "Confirm that you want search engines to stop crawling the entire website." };
  const at = nowIso();
  await core.batch([
    core.prepare("INSERT INTO app_settings (key, value, updated_at, updated_by) VALUES (?, ?, ?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at, updated_by = excluded.updated_by").bind(KEY, JSON.stringify(s), at, admin),
    auditStatement(core, { actor: admin, action: "seo.robots_changed", targetType: "seo", detail: { rules: s.disallow.length, blockAll: s.blockAll, weeklyAudit: s.weeklyAudit } }, at),
  ]);
  return { ok: true };
}

export function robotsText(s: SeoSettings, sitemap: string): string {
  const lines = ["User-agent: *", ...(s.blockAll ? ["Disallow: /"] : ["Allow: /", ...FIXED_DISALLOW.map((p) => `Disallow: ${p}`), ...s.disallow.map((p) => `Disallow: ${p}`)]), "", `Sitemap: ${sitemap}`, ""];
  return lines.join("\n");
}

/** Whether robots rules block a path (simple prefix and * / $ matching, as search engines read them). */
export function blockedBy(s: SeoSettings, path: string): string | null {
  if (s.blockAll) return "/";
  for (const rule of [...FIXED_DISALLOW, ...s.disallow]) {
    const re = new RegExp(`^${rule.replace(/[.+?^{}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*")}`);
    if (re.test(path)) return rule;
  }
  return null;
}
