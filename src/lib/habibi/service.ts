// Habibi request handling (C-70), separate from the route so it is tested without a Worker.
// Order: validate input → provider configured? → limits (burst per instance, daily per person and per
// workspace) → per-instance answer cache → one provider call with a timeout → strict validation.
// Nothing here searches, reveals, exports, spends credits or changes settings: the answer is a filter
// state that the browser then runs through the existing search API, with all of that API's checks.
import { callJson, type AiFailure, type Fetcher } from "@/lib/ai/providers";
import { decryptKey, getAiSettings, type AiSettings } from "@/lib/ai/settings";
import type { Db } from "@/lib/db/types";
import type { PrivacyKeyEnv } from "@/lib/privacy/keys";
import { currentParams, MAX_MESSAGE, MAX_TURNS, PRODUCTS, responseSchema, systemPrompt, userPrompt, validate, type Interpretation, type Product, type Turn, type Vocabulary } from "./interpret";

export type CounterKv = { get(key: string): Promise<string | null>; put(key: string, value: string, opts?: { expirationTtl?: number }): Promise<void> };

export type HabibiRequest = { workspaceId: string; message: string; product: Product | null; params: string; turns: Turn[] };
export type HabibiOutcome =
  | { ok: true; result: Interpretation; cached: boolean }
  | { ok: false; status: number; error: "invalid" | "not_configured" | "limit_user" | "limit_workspace" | "busy" | AiFailure; message: string };

const MESSAGES: Record<AiFailure, string> = {
  invalid_key: "Habibi isn't available right now (the AI provider refused our key). Your filters are unchanged; use the search pages meanwhile.",
  bad_model: "Habibi isn't available right now (the AI model isn't available). Your filters are unchanged; use the search pages meanwhile.",
  rate_limited: "The AI provider is busy. Try again in a minute.",
  timeout: "Habibi took too long to answer. Try again, or use the search pages.",
  unavailable: "Habibi couldn't reach the AI provider. Try again in a moment.",
  malformed: "Habibi couldn't understand that one. Try rephrasing, e.g. \"Find CEOs in Dubai\".",
  refused: "Habibi can't help with that request. Try a search for people, companies or local businesses.",
};

/** Parses and bounds the browser's request body. Never trusts it beyond shape and size. */
export function parseRequest(body: unknown): HabibiRequest | null {
  if (typeof body !== "object" || body === null) return null;
  const b = body as Record<string, unknown>;
  if (typeof b.workspaceId !== "string" || typeof b.message !== "string") return null;
  const message = b.message.replace(/\s+/g, " ").trim();
  if (!message || message.length > MAX_MESSAGE) return null;
  const product = PRODUCTS.includes(b.product as Product) ? (b.product as Product) : null;
  const params = typeof b.params === "string" && b.params.length <= 2000 ? b.params : "";
  const turns: Turn[] = Array.isArray(b.turns)
    ? b.turns
        .filter((t): t is Turn => typeof t === "object" && t !== null && ((t as Turn).role === "user" || (t as Turn).role === "habibi") && typeof (t as Turn).text === "string")
        .slice(-MAX_TURNS)
        .map((t) => ({ role: t.role, text: t.text.slice(0, MAX_MESSAGE) }))
    : [];
  return { workspaceId: b.workspaceId, message, product, params: currentParams(product, params), turns };
}

/** Calendar day in the UAE (Asia/Dubai, UTC+4, no daylight saving). */
export const uaeDay = (now = Date.now()) => new Date(now + 4 * 3600_000).toISOString().slice(0, 10);

// Per-instance protections: a short burst limit and a small answer cache (identical question with
// identical state → no second provider call).
const BURST = { windowMs: 60_000, max: 12 };
const bursts = new Map<string, number[]>();
const cache = new Map<string, { at: number; result: Interpretation }>();
const CACHE_MS = 10 * 60_000;

export function resetHabibiMemory() {
  bursts.clear();
  cache.clear();
}

async function digest(s: string) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
}

export type HabibiDeps = {
  core: Db;
  env: PrivacyKeyEnv;
  kv: CounterKv | undefined;
  vocabulary: () => Promise<Vocabulary>;
  userId: string;
  fetcher?: Fetcher;
  timeoutMs?: number;
  now?: () => number;
  settings?: AiSettings;
};

export async function interpret(req: HabibiRequest, d: HabibiDeps): Promise<HabibiOutcome> {
  const now = d.now?.() ?? Date.now();
  const s = d.settings ?? (await getAiSettings(d.core));
  const provider = s.active;
  const cfg = provider ? s.providers[provider] : null;
  if (!provider || !cfg?.enabled || !cfg.model) return { ok: false, status: 503, error: "not_configured", message: "Habibi isn't switched on yet. Use the People, Companies or Local businesses search meanwhile." };
  const apiKey = await decryptKey(d.env, s, provider);
  if (!apiKey) return { ok: false, status: 503, error: "not_configured", message: "Habibi isn't available right now. Use the search pages meanwhile." };

  const vocab = await d.vocabulary();
  const system = systemPrompt(vocab);
  const user = userPrompt({ product: req.product, params: req.params }, req.turns, req.message);
  const key = await digest(`${provider}|${cfg.model}|${system}|${user}`);
  const hit = cache.get(key);
  if (hit && now - hit.at < CACHE_MS) return { ok: true, result: hit.result, cached: true };

  const recent = (bursts.get(d.userId) ?? []).filter((t) => now - t < BURST.windowMs);
  if (recent.length >= BURST.max) return { ok: false, status: 429, error: "busy", message: "That's a lot of messages at once. Wait a few seconds and try again." };

  // Daily limits (admin-set). KV counters: eventually consistent, so simultaneous messages can pass
  // a limit by a few; they exist to cap cost, not to bill. No KV binding = fail closed.
  if (!d.kv) return { ok: false, status: 503, error: "not_configured", message: "Habibi isn't available right now. Use the search pages meanwhile." };
  const day = uaeDay(now);
  const uKey = `habibi:u:${d.userId}:${day}`;
  const wKey = `habibi:w:${req.workspaceId}:${day}`;
  const [u, w] = await Promise.all([d.kv.get(uKey), d.kv.get(wKey)]);
  const used = { u: Number(u) || 0, w: Number(w) || 0 };
  if (used.u >= s.limits.perUserPerDay) return { ok: false, status: 429, error: "limit_user", message: `You've used today's ${s.limits.perUserPerDay} Habibi messages. The limit resets at midnight UAE time; the search pages work as usual.` };
  if (used.w >= s.limits.perWorkspacePerDay) return { ok: false, status: 429, error: "limit_workspace", message: "Your workspace has used today's Habibi messages. The limit resets at midnight UAE time; the search pages work as usual." };
  recent.push(now);
  bursts.set(d.userId, recent);
  // Counted before the call, so failing calls still count (a broken provider can't be hammered).
  await Promise.all([d.kv.put(uKey, String(used.u + 1), { expirationTtl: 2 * 86_400 }), d.kv.put(wKey, String(used.w + 1), { expirationTtl: 2 * 86_400 })]);

  const r = await callJson(provider, { apiKey, model: cfg.model, system, user, schema: responseSchema(), fetcher: d.fetcher, timeoutMs: d.timeoutMs });
  if (!r.ok) return { ok: false, status: r.code === "malformed" || r.code === "refused" ? 422 : 503, error: r.code, message: MESSAGES[r.code] };
  const result = validate(r.json, vocab);
  if (!result) return { ok: false, status: 422, error: "malformed", message: MESSAGES.malformed };
  if (cache.size > 500) cache.clear();
  cache.set(key, { at: now, result });
  return { ok: true, result, cached: false };
}
