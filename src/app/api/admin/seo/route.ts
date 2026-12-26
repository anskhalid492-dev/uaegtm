// Admin → Marketing → SEO: every change (C-142). Admin session + same-origin (requireAdminApi); each service
// validates its input and writes an audit entry. Nothing here edits page content: only SEO settings.
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { requireAdminApi } from "@/lib/admin/guard";
import { getCoreDb } from "@/lib/db/core";
import { json, readJson } from "@/lib/http";
import { forgetRules } from "@/lib/seo/edge";
import * as gsc from "@/lib/seo/gsc";
import { setIssueStatus } from "@/lib/seo/insights";
import { deleteKeyword, reviewOverlap, saveKeyword } from "@/lib/seo/keywords";
import { readFor, saveFor } from "@/lib/seo/overrides";
import { deleteRedirect, saveRedirect, setRedirectEnabled } from "@/lib/seo/redirects";
import { startAudit } from "@/lib/seo/runner";
import { cleanRules, getSeoSettings, saveSeoSettings } from "@/lib/seo/settings";
import type { JobMessage } from "@/lib/jobs/types";

export const dynamic = "force-dynamic";
const str = (v: unknown) => (typeof v === "string" ? v : "");
const obj = (v: unknown) => (v && typeof v === "object" ? (v as Record<string, unknown>) : {});

export async function POST(request: Request) {
  const a = await requireAdminApi(request);
  if (!a.ok) return a.response;
  const b = (await readJson(request, 100_000)) as Record<string, unknown> | undefined;
  if (!b || typeof b.op !== "string") return json({ error: "Couldn't read the request." }, 400);
  const core = await getCoreDb();
  const { env } = await getCloudflareContext({ async: true });
  const out = (r: { ok: boolean; status?: number; error?: string } & Record<string, unknown>) => (r.ok ? json(r) : json(r, r.status ?? 400));
  switch (b.op) {
    case "audit.start":
      return out(await startAudit({ DB: core, JOBS: (env as unknown as { JOBS?: Queue<JobMessage> }).JOBS }, a.email, "manual"));
    case "issue.status": {
      const s = str(b.status);
      if (s !== "resolved" && s !== "ignored" && s !== "open") return json({ error: "Choose resolved, ignored or open." }, 400);
      return out(await setIssueStatus(core, a.email, str(b.id), s));
    }
    case "meta.read":
      return json({ ok: true, page: await readFor(core, str(b.path)) });
    case "meta.save": {
      const r = await saveFor(core, a.email, str(b.path), b.fields, str(b.notes), typeof b.version === "number" ? b.version : undefined);
      forgetRules();
      return out(r);
    }
    case "redirect.save": {
      const r = await saveRedirect(core, a.email, str(b.id) || null, obj(b.redirect));
      forgetRules();
      return out(r);
    }
    case "redirect.enable": {
      const r = await setRedirectEnabled(core, a.email, str(b.id), b.enabled === true);
      forgetRules();
      return out(r);
    }
    case "redirect.delete": {
      const r = await deleteRedirect(core, a.email, str(b.id));
      forgetRules();
      return out(r);
    }
    case "keyword.save":
      return out(await saveKeyword(core, a.email, str(b.id) || null, obj(b.keyword)));
    case "keyword.delete":
      return out(await deleteKeyword(core, a.email, str(b.id)));
    case "overlap.review":
      return out(await reviewOverlap(core, a.email, str(b.key), str(b.status), str(b.note)));
    case "settings.save": {
      const rules = cleanRules(str(b.rules));
      if ("error" in rules) return json({ error: rules.error }, 400);
      const cur = await getSeoSettings(core);
      return out(await saveSeoSettings(core, a.email, { disallow: rules.rules, blockAll: b.blockAll === true, weeklyAudit: b.weeklyAudit === undefined ? cur.weeklyAudit : b.weeklyAudit === true }, b.confirmBlockAll === true));
    }
    case "gsc.property":
      return out(await gsc.chooseProperty(core, a.email, str(b.property)));
    case "gsc.disconnect":
      return out(await gsc.disconnect(core, env as unknown as gsc.GscEnv, (u, i) => fetch(u, i), a.email));
    default:
      return json({ error: "Unknown action." }, 400);
  }
}

