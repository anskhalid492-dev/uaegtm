// Builds the reveal dependencies from the Worker environment (server only). Fails closed: missing
// keys or a missing identity database throw, so nothing is shown or charged.
import { getCloudflareContext } from "@opennextjs/cloudflare";
import type { Db } from "@/lib/db/types";
import { loadContactKeys } from "@/lib/identity/crypto";
import type { JournalStore } from "@/lib/privacy/journal";
import { loadPrivacyKeys, type PrivacyKeyEnv } from "@/lib/privacy/keys";
import { e2eLocal } from "@/lib/auth/config";
import { mockVerifyFetch } from "@/lib/verification/mock";
import { getEvSettings } from "@/lib/verification/settings";
import { verifierFrom } from "@/lib/verification/service";
import type { RevealDeps } from "./reveals";

export type RevealEnv = PrivacyKeyEnv & { B2B_DB: Db; IDENTITY_DB?: Db; FILES: JournalStore; APP_ENV?: string; E2E_MODE?: string; PUBLIC_APP_URL?: string };

export async function revealDepsFor(core: Db): Promise<RevealDeps> {
  const { env } = await getCloudflareContext({ async: true });
  return revealDepsFromEnv(core, env as unknown as RevealEnv);
}

/** The same, from a Worker env directly (queue consumer and cron run outside OpenNext). */
export async function revealDepsFromEnv(core: Db, e: RevealEnv): Promise<RevealDeps> {
  const [pk, ck] = await Promise.all([loadPrivacyKeys(e), loadContactKeys(e)]);
  if (!pk.ok || !ck.ok || !e.IDENTITY_DB) throw new Error("reveals unavailable: keys or identity database missing");
  // Email verification (C-80): only when an admin switched it on. Local end-to-end tests use a mock
  // provider (never a deployed environment), so tests never call or pay a real provider.
  const ev = await getEvSettings(core);
  const fetcher = e2eLocal(e as never, e.PUBLIC_APP_URL ?? "") ? mockVerifyFetch : undefined;
  const verify = verifierFrom(core, pk.keys, ev, e, fetcher);
  return { core, b2b: e.B2B_DB, identity: e.IDENTITY_DB, contactKeys: ck.keys, privacy: { core, keys: pk.keys, journal: e.FILES }, appEnv: e.APP_ENV, verify };
}
