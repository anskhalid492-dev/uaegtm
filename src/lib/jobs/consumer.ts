import { processEvent } from "@/lib/billing/core";
import { billingDeps, type BillingEnv } from "@/lib/billing/env";
import { runDelivery, type RunnerEnv } from "@/lib/integrations/google/runner";
import type { JobMessage } from "./types";

// Runs in the Worker's `queue` handler (see worker.ts at the repo root).
export async function handleJobBatch(
  batch: MessageBatch<JobMessage>,
  env: CloudflareEnv,
): Promise<void> {
  // KV allows ~1 write/sec per key, so health pings are collapsed into one
  // write per batch instead of one write per message.
  let latestPing: string | null = null;

  for (const msg of batch.messages) {
    try {
      switch (msg.body.type) {
        case "health.ping":
          if (!latestPing || msg.body.sentAt > latestPing) latestPing = msg.body.sentAt;
          break;
        case "billing.event": {
          const r = await processEvent(billingDeps(env as unknown as BillingEnv), msg.body.eventRowId);
          // A failed event stays stored; the reconciliation cron retries it (up to 5 attempts).
          if (r.status === "failed") console.warn("billing event failed", { eventRowId: msg.body.eventRowId, detail: r.detail });
          break;
        }
        case "sheets.deliver": {
          // Leased, resumable and idempotent; a follow-up message is sent when more work is due.
          const r = await runDelivery(env as unknown as RunnerEnv, msg.body.deliveryId);
          if (r.status === "failed") console.warn("sheets delivery failed", { deliveryId: msg.body.deliveryId, error: r.error });
          break;
        }
        case "enrich.company":
        case "verify.email":
          // Not implemented yet: leave on the queue's retry path so nothing is lost.
          msg.retry({ delaySeconds: 300 });
          continue;
      }
      msg.ack();
    } catch (e) {
      console.error("job failed", msg.id, msg.body.type, e);
      msg.retry();
    }
  }

  if (latestPing) {
    try {
      await env.KV.put("health:last_job", latestPing, { expirationTtl: 3600 });
    } catch (e) {
      // Health bookkeeping only; never fail the batch for it.
      console.warn("health:last_job write skipped", e);
    }
  }
}
