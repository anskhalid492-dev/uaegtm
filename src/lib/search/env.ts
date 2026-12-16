// Server-only wiring of the search service to Cloudflare bindings: the privacy guard (suppression
// registry), the taxonomy word matcher, the rate-limit bindings, the Cache API and the pressure signal.

import { getCloudflareContext } from "@opennextjs/cloudflare";
import type { Db } from "@/lib/db/types";
import type { JournalStore } from "@/lib/privacy/journal";
import { loadPrivacyKeys, type PrivacyKeyEnv } from "@/lib/privacy/keys";
import { startHeadRead, type HeadRead } from "@/lib/privacy/journal";
import { checkSubjects } from "@/lib/privacy/suppression";
import { taxonomyMatcher, type CategoryMatcher } from "./category-words";
import type { PrivacyGuard } from "./d1-local";
import { signalPressure, type PressureKv } from "./pressure";
import { parsePolicy, sharedLimiter, type LimiterNamespace, type SharedLimiter } from "./limiter";
import { sourceRefForms } from "@/lib/sources/key";
import { cacheApi, type Limiter, type ProtectDeps } from "./protect";

export type SearchEnv = PrivacyKeyEnv & {
  DB: Db;
  LOCAL_DB: Db;
  B2B_DB: Db;
  FILES: JournalStore;
  KV?: PressureKv;
  SEARCH_USER_LIMIT?: Limiter;
  SEARCH_WORKSPACE_LIMIT?: Limiter;
  /** Durable Object namespace for strict shared limits (staging first; absent = per-isolate + binding only). */
  SEARCH_LIMITER?: LimiterNamespace;
  /** JSON limits, e.g. {"userPer10s":40,"workspacePer10s":150,"countsCost":2,"lease":4}. */
  SEARCH_LIMITS?: string;
};

// One limiter client per isolate (it keeps leased units between requests).
let shared: { ns: LimiterNamespace; raw: string | undefined; limiter: SharedLimiter } | null = null;
function sharedFor(env: SearchEnv): SharedLimiter | undefined {
  if (!env.SEARCH_LIMITER) return undefined;
  if (!shared || shared.ns !== env.SEARCH_LIMITER || shared.raw !== env.SEARCH_LIMITS)
    shared = {
      ns: env.SEARCH_LIMITER,
      raw: env.SEARCH_LIMITS,
      limiter: sharedLimiter(env.SEARCH_LIMITER, parsePolicy(env.SEARCH_LIMITS), (e) => console.error("search limiter unreachable; per-instance limits apply", { error: String(e).slice(0, 120) })),
    };
  return shared.limiter;
}

export async function searchEnv(): Promise<SearchEnv> {
  const { env } = await getCloudflareContext({ async: true });
  return env as unknown as SearchEnv;
}

/** Suppressed businesses are never shown (fails closed: an unavailable registry fails the search). */
export async function privacyGuard(env: SearchEnv): Promise<PrivacyGuard> {
  const keys = await loadPrivacyKeys(env);
  if (!keys.ok) throw new Error(`privacy keys unavailable: ${keys.reason}`);
  const ctx = { core: env.DB, keys: keys.keys, journal: env.FILES };
  const make = (head?: HeadRead): PrivacyGuard => async (rows) => {
    // Rows carry the compact source key; the suppression registry holds full source ids.
    const refs = await sourceRefForms(env.DB, rows.map((r) => r.sourceRecord));
    const blocked = await checkSubjects(ctx, new Map(rows.map((r, i) => [r.id, { sourceRecords: refs[i], ...(r.contactId ? { contactIds: [r.contactId] } : {}) }])), new Date(), head);
    return new Set([...blocked].filter(([, b]) => b === "all").map(([id]) => id));
  };
  // begin(): one request's guard, with the journal-head read started now so it overlaps the search
  // query. Single use per request (a fresh read each time; never shared between requests).
  return Object.assign(make(), { begin: () => make(startHeadRead(ctx.journal)) });
}

// Per isolate: the taxonomy matcher (cached 5 min) and the index version (cached 2 s, for cache keys).
let matcher: CategoryMatcher | null = null;
export function categoryWordsFor(core: Db): CategoryMatcher {
  return (matcher ??= taxonomyMatcher(core));
}
const versions = new Map<string, { at: number; v: number }>();
const dbIds = new WeakMap<Db, number>();
let nextDbId = 0;
export function versionReader(db: Db, table: "search_local_state" | "search_b2b_state" = "search_local_state"): () => Promise<number> {
  if (!dbIds.has(db)) dbIds.set(db, nextDbId++);
  const key = `${dbIds.get(db)}:${table}`;
  return async () => {
    const hit = versions.get(key);
    if (hit && Date.now() - hit.at < 2000) return hit.v;
    const v = (await db.prepare(`SELECT version FROM ${table} WHERE id = 1`).first<{ version: number }>())?.version ?? 0;
    versions.set(key, { at: Date.now(), v });
    return v;
  };
}

export function protectionFor(env: SearchEnv, db: Db, state: "search_local_state" | "search_b2b_state" = "search_local_state"): ProtectDeps {
  return {
    shared: sharedFor(env),
    userLimiter: env.SEARCH_USER_LIMIT,
    workspaceLimiter: env.SEARCH_WORKSPACE_LIMIT,
    cache: cacheApi(typeof caches !== "undefined" ? (caches as unknown as { default: Cache }).default : undefined),
    version: versionReader(db, state),
    onPressure: () => void signalPressure(env.KV),
  };
}
