// Habibi Research Assistant (founder brief, 2026-12-24). The customer describes what they sell; Habibi suggests
// which kinds of UAE businesses and roles could be relevant, and why. Same provider, key, limits and rules as
// Habibi (C-70): the model sees only the customer's description, recent turns of this research and the values
// the searches accept. It never sees records, counts or contact values.
//
// Three things are kept apart, and the page labels them so:
// - Suggestions: the model's commercial hypotheses (audiences, reasons, characteristics, next steps).
// - Supported filters: what UAEGTM can actually search, checked here against the live vocabulary. A
//   suggested category the app doesn't have becomes a Keywords search, labelled as one (founder, 2026-12-24).
// - Matching results: only what the real search returns, after the customer reviews and runs it.
import { recordAiFailure } from "@/lib/ai/diagnostics";
import { callJson, type Fetcher } from "@/lib/ai/providers";
import { FUNCTIONS, SENIORITY } from "@/lib/b2b/labels";
import type { Db } from "@/lib/db/types";
import type { PrivacyKeyEnv } from "@/lib/privacy/keys";
import type { Vocabulary } from "./interpret";
import { aiReady, countMessage, failureMessage, type CounterKv } from "./service";
import type { Audience, Report, Role } from "./research-plan";
export { planSearches, type Audience, type Report, type Role, type SearchPlan } from "./research-plan";

export const MAX_DESCRIPTION = 600;
export const MAX_AUDIENCES = 8;
export const MAX_ROLES = 6;

export type ResearchTurn = { role: "user" | "habibi"; text: string };
export type ResearchAnswer = { kind: "report"; report: Report } | { kind: "clarify"; question: string } | { kind: "unsupported"; reply: string };

export function researchSchema(): Record<string, unknown> {
  const str = { type: "string" };
  const arr = (items: Record<string, unknown>) => ({ type: "array", items });
  const obj = (props: Record<string, unknown>) => ({ type: "object", additionalProperties: false, required: Object.keys(props), properties: props });
  return obj({
    kind: { type: "string", enum: ["report", "clarify", "unsupported"] },
    question: str,
    product: str,
    purpose: str,
    audiences: arr(obj({ name: str, why: str, category: str, industry: str, keywords: str })),
    emirates: arr(str),
    characteristics: arr(str),
    roles: arr(obj({ title: str, why: str, seniority: arr(str), function: str })),
    next_steps: arr(str),
    unsupported: arr(str),
  });
}

export function researchSystemPrompt(v: Vocabulary): string {
  const list = (xs: string[]) => (xs.length ? xs.join(" | ") : "none available");
  return [
    "RESEARCH_MODE. You are Habibi, the research assistant inside UAEGTM, a UAE B2B data platform.",
    "The customer tells you what they sell. Suggest which kinds of UAE businesses could use it, and why, as commercial hypotheses.",
    "Rules: never claim a business needs the product, has purchasing intent or a budget; never name or invent real companies, people, counts, statistics or market sizes; write reasons as 'may', 'could', 'often'.",
    "If the product or service is not clear enough to suggest audiences, set kind to 'clarify' and ask one short question. If the request is not about finding business customers in the UAE, set kind to 'unsupported' with a one-line reply in 'question'.",
    `Up to ${MAX_AUDIENCES} audiences. For each, 'category' must be copied exactly from the allowed local business category ids, or ''. 'industry' must be copied exactly from the allowed company industries, or ''. 'keywords' is one to three plain words a business name or listing might contain (e.g. 'bakery').`,
    `Allowed local business category ids (id=label): ${list(v.categories.map((c) => `${c.id}=${c.label}`))}.`,
    `Allowed company industries (copy exactly): ${list(v.industries)}.`,
    `Allowed emirate codes (id=label): ${list(v.emirates.map((e) => `${e.id}=${e.label}`))}. Use the ones the customer named; if they named none, suggest the ones that fit and say why in 'characteristics'.`,
    `Up to ${MAX_ROLES} decision-maker roles, only when a role plausibly decides on this kind of purchase; otherwise none. 'seniority' ids from: ${SENIORITY.map((o) => o.id).join(", ")}. 'function' one id from: ${FUNCTIONS.map((o) => o.id).join(", ")}, or ''.`,
    "'characteristics': short traits of businesses that fit (e.g. 'takes payments in store'). 'next_steps': up to four short steps inside UAEGTM. 'unsupported': anything the customer asked to filter by that these values can't express.",
    "Answer in English, plainly, without marketing language.",
  ].join("\n");
}

export function researchUserPrompt(turns: ResearchTurn[], message: string): string {
  const history = turns.map((t) => `${t.role === "user" ? "CUSTOMER" : "HABIBI"}: ${t.text}`).join("\n");
  return `${history ? `EARLIER_TURNS:\n${history}\n` : ""}LATEST_MESSAGE: ${message}`;
}

const clean = (s: unknown, max: number) => (typeof s === "string" ? s.replace(/[\u0000-\u001F\u007F<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, max) : "");
const words = (s: unknown) => clean(s, 60).replace(/[^\p{L}\p{N}&' -]/gu, " ").replace(/\s+/g, " ").trim().split(" ").slice(0, 3).join(" ");

/** Keeps only what the searches accept; everything else is dropped or turned into keywords. */
export function validateResearch(raw: unknown, v: Vocabulary): ResearchAnswer | null {
  if (typeof raw !== "object" || raw === null) return null;
  const r = raw as Record<string, unknown>;
  if (r.kind === "clarify") { const q = clean(r.question, 300); return q ? { kind: "clarify", question: q } : null; }
  if (r.kind === "unsupported") return { kind: "unsupported", reply: clean(r.question, 300) || "Habibi research helps you find business customers in the UAE. Tell it what you sell." };
  if (r.kind !== "report" || !Array.isArray(r.audiences)) return null;
  const cats = new Map(v.categories.map((c) => [c.id, c.label]));
  const inds = new Set(v.industries);
  const codes = new Set(v.emirates.map((e) => e.id));
  const sen = new Set(SENIORITY.map((o) => o.id));
  const fun = new Set(FUNCTIONS.map((o) => o.id));
  const seen = new Set<string>();
  const audiences: Audience[] = [];
  for (const a of r.audiences.slice(0, MAX_AUDIENCES * 2)) {
    if (typeof a !== "object" || a === null) continue;
    const x = a as Record<string, unknown>;
    const name = clean(x.name, 60);
    if (!name || seen.has(name.toLowerCase())) continue;
    const category = typeof x.category === "string" && cats.has(x.category) ? x.category : null;
    const industry = typeof x.industry === "string" && inds.has(x.industry) ? x.industry : null;
    const keywords = words(x.keywords) || words(name);
    if (!keywords && !category) continue;
    seen.add(name.toLowerCase());
    audiences.push({ name, why: clean(x.why, 240), category, categoryLabel: category ? cats.get(category)! : null, industry, keywords });
    if (audiences.length === MAX_AUDIENCES) break;
  }
  if (!audiences.length) return null;
  const strings = (xs: unknown, n: number, max: number) => (Array.isArray(xs) ? xs.map((s) => clean(s, max)).filter(Boolean).slice(0, n) : []);
  const roles: Role[] = (Array.isArray(r.roles) ? r.roles : [])
    .map((o): Role | null => {
      if (typeof o !== "object" || o === null) return null;
      const x = o as Record<string, unknown>;
      const title = clean(x.title, 60);
      if (!title) return null;
      return { title, why: clean(x.why, 200), seniority: (Array.isArray(x.seniority) ? x.seniority : []).filter((s): s is string => typeof s === "string" && sen.has(s)).slice(0, 4), function: typeof x.function === "string" && fun.has(x.function) ? x.function : null };
    })
    .filter((x): x is Role => !!x)
    .slice(0, MAX_ROLES);
  return {
    kind: "report",
    report: {
      product: clean(r.product, 120) || "Your product",
      purpose: clean(r.purpose, 300),
      audiences,
      emirates: [...new Set((Array.isArray(r.emirates) ? r.emirates : []).filter((e): e is string => typeof e === "string" && codes.has(e)))],
      characteristics: strings(r.characteristics, 6, 160),
      roles,
      nextSteps: strings(r.next_steps, 4, 160),
      unsupported: strings(r.unsupported, 4, 80),
    },
  };
}

export type ResearchRequest = { workspaceId: string; message: string; turns: ResearchTurn[] };

export function parseResearchRequest(body: unknown): ResearchRequest | null {
  if (typeof body !== "object" || body === null) return null;
  const b = body as Record<string, unknown>;
  if (typeof b.workspaceId !== "string" || typeof b.message !== "string") return null;
  const message = b.message.replace(/\s+/g, " ").trim();
  if (!message || message.length > MAX_DESCRIPTION) return null;
  const turns = (Array.isArray(b.turns) ? b.turns : [])
    .filter((t): t is ResearchTurn => typeof t === "object" && t !== null && ((t as ResearchTurn).role === "user" || (t as ResearchTurn).role === "habibi") && typeof (t as ResearchTurn).text === "string")
    .slice(-6)
    .map((t) => ({ role: t.role, text: t.text.slice(0, MAX_DESCRIPTION) }));
  return { workspaceId: b.workspaceId, message, turns };
}

export type ResearchDeps = { core: Db; env: PrivacyKeyEnv; kv: CounterKv | undefined; userId: string; vocabulary: () => Promise<Vocabulary>; fetcher?: Fetcher; timeoutMs?: number; now?: () => number };
export type ResearchOutcome = { ok: true; answer: ResearchAnswer } | { ok: false; status: number; error: string; message: string };

export async function runResearch(req: ResearchRequest, d: ResearchDeps): Promise<ResearchOutcome> {
  const ready = await aiReady(d);
  if ("ok" in ready) return ready;
  const limited = await countMessage(d, req.workspaceId, ready.settings, d.now?.() ?? Date.now());
  if (limited) return limited;
  const vocab = await d.vocabulary();
  const r = await callJson(ready.provider, { apiKey: ready.apiKey, model: ready.model, system: researchSystemPrompt(vocab), user: researchUserPrompt(req.turns, req.message), schema: researchSchema(), fetcher: d.fetcher, timeoutMs: d.timeoutMs ?? 25_000 });
  if (!r.ok) {
    console.error("habibi research provider failure", { provider: ready.provider, model: ready.model, code: r.code, detail: r.detail });
    await recordAiFailure(d.kv, { feature: "research", provider: ready.provider, model: ready.model, code: r.code, detail: r.detail ?? null });
  }
  if (!r.ok) return { ok: false, status: r.code === "malformed" || r.code === "refused" ? 422 : 503, error: r.code, message: r.code === "malformed" ? "Habibi couldn't put that research together. Try describing what you sell in one sentence." : failureMessage(r.code) };
  const answer = validateResearch(r.json, vocab);
  if (!answer) return { ok: false, status: 422, error: "malformed", message: "Habibi couldn't put that research together. Try describing what you sell in one sentence." };
  return { ok: true, answer };
}
