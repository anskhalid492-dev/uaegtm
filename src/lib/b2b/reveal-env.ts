// Builds the reveal dependencies from the Worker environment (server only). Fails closed: missing
// keys or a missing identity database throw, so nothing is shown or charged.
import { getCloudflareContext } from "@opennextjs/cloudflare";
import type { Db } from "@/lib/db/types";
import { loadContactKeys } from "@/lib/identity/crypto";
import type { JournalStore } from "@/lib/privacy/journal";
import { loadPrivacyKeys, type PrivacyKeyEnv } from "@/lib/privacy/keys";
import type { RevealDeps } from "./reveals";

type RevealEnv = PrivacyKeyEnv & { B2B_DB: Db; IDENTITY_DB?: Db; FILES: JournalStore; APP_ENV?: string };

export async function revealDepsFor(core: Db): Promise<RevealDeps> {
  const { env } = await getCloudflareContext({ async: true });
  const e = env as unknown as RevealEnv;
  const [pk, ck] = await Promise.all([loadPrivacyKeys(e), loadContactKeys(e)]);
  if (!pk.ok || !ck.ok || !e.IDENTITY_DB) throw new Error("reveals unavailable: keys or identity database missing");
  return { core, b2b: e.B2B_DB, identity: e.IDENTITY_DB, contactKeys: ck.keys, privacy: { core, keys: pk.keys, journal: e.FILES }, appEnv: e.APP_ENV };
}
