// Runs Google Sheets deliveries from the Worker's queue consumer and cron (outside OpenNext, env only).
import type { Db } from "@/lib/db/types";
import { revealDepsFromEnv, type RevealEnv } from "@/lib/b2b/reveal-deps";
import { oauthClient, type GoogleEnv } from "./client";
import { deliver, dueDeliveries, type DeliverResult } from "./delivery";

export type RunnerEnv = RevealEnv & GoogleEnv & { DB: Db; LOCAL_DB: Db; JOBS?: { send(m: unknown, o?: { delaySeconds?: number }): Promise<void> } };

export async function runDelivery(env: RunnerEnv, deliveryId: string): Promise<DeliverResult> {
  const client = oauthClient(env);
  if (!client) return { status: "paused" };
  const reveal = await revealDepsFromEnv(env.DB, env);
  const r = await deliver({ core: env.DB, env, client, exports: { ...reveal, local: env.LOCAL_DB }, appEnv: env.APP_ENV }, deliveryId);
  // Long exports continue in a fresh invocation; Google hiccups come back after a backoff.
  if (env.JOBS && (r.status === "continue" || r.status === "retry")) await env.JOBS.send({ type: "sheets.deliver", deliveryId }, r.delaySeconds ? { delaySeconds: r.delaySeconds } : undefined);
  return r;
}

/** Cron (every 15 minutes): re-queues deliveries that are due and not being worked on. */
export async function requeueDeliveries(env: RunnerEnv): Promise<number> {
  if (!env.JOBS) return 0;
  const ids = await dueDeliveries(env.DB);
  for (const id of ids) await env.JOBS.send({ type: "sheets.deliver", deliveryId: id });
  return ids.length;
}
