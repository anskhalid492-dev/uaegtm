// Server-only wiring for AI integrations: the Worker env, the HTTP client to use, and the vocabulary
// Habibi may use (read from the databases, cached briefly per instance).
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { e2eLocal } from "@/lib/auth/config";
import type { Db } from "@/lib/db/types";
import type { Vocabulary } from "@/lib/habibi/interpret";
import type { CounterKv } from "@/lib/habibi/service";
import { mockAiFetch } from "./mock";
import type { Fetcher } from "./providers";

export type AiEnv = Record<string, unknown> & { DB: Db; B2B_DB: Db; KV?: CounterKv; APP_ENV?: string; E2E_MODE?: string; PUBLIC_APP_URL?: string };

export async function aiEnv(): Promise<AiEnv> {
  const { env } = await getCloudflareContext({ async: true });
  return env as unknown as AiEnv;
}

/** The real providers everywhere, except the local end-to-end tests (never a deployed environment). */
export function aiFetcher(env: AiEnv): Fetcher | undefined {
  return e2eLocal(env, env.PUBLIC_APP_URL ?? "") ? mockAiFetch : undefined;
}

let vocab: { at: number; v: Vocabulary } | null = null;

/** Emirates and categories from the core DB, industries of published companies (never hardcoded). */
export async function loadVocabulary(env: AiEnv): Promise<Vocabulary> {
  if (vocab && Date.now() - vocab.at < 10 * 60_000) return vocab.v;
  const [emirates, categories, industries] = await Promise.all([
    env.DB.prepare("SELECT code AS id, name_en AS label FROM emirates ORDER BY sort_order").all<{ id: string; label: string }>(),
    env.DB.prepare("SELECT id, name_en AS label FROM taxonomy_nodes WHERE kind = 'category' AND status = 'active' ORDER BY name_en LIMIT 10000").all<{ id: string; label: string }>(),
    env.B2B_DB.prepare("SELECT DISTINCT industry FROM search_companies WHERE industry IS NOT NULL AND industry <> '' ORDER BY industry LIMIT 300")
      .all<{ industry: string }>()
      .catch(() => ({ results: [] as { industry: string }[] })),
  ]);
  const v = { emirates: emirates.results, categories: categories.results, industries: industries.results.map((r) => r.industry) };
  if (v.industries.length) vocab = { at: Date.now(), v }; // an empty index (nothing published yet) isn't cached
  return v;
}
