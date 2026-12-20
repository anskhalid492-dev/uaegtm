// Google Sheets dependencies inside the Next.js app (routes and pages), from the Worker env.
import { getCloudflareContext } from "@opennextjs/cloudflare";
import type { Db } from "@/lib/db/types";
import type { PrivacyKeyEnv } from "@/lib/privacy/keys";
import { googleFetch, oauthClient, type GoogleEnv } from "./client";
import type { SheetsServiceDeps } from "./service";

export type AppSheetsEnv = GoogleEnv & PrivacyKeyEnv & { KV: KVNamespace; JOBS?: { send(m: unknown): Promise<void> } };

export async function sheetsEnv(): Promise<AppSheetsEnv> {
  return (await getCloudflareContext({ async: true })).env as unknown as AppSheetsEnv;
}

export async function sheetsServiceDeps(core: Db): Promise<SheetsServiceDeps> {
  const env = await sheetsEnv();
  // Without credentials the client is a stand-in that never reaches Google; the gate refuses first.
  const client = oauthClient(env) ?? { clientId: "", clientSecret: "", redirectUri: "", fetch: googleFetch(env) };
  return { core, env, client, kv: env.KV, enqueue: async (deliveryId) => void (await env.JOBS?.send({ type: "sheets.deliver", deliveryId })) };
}
