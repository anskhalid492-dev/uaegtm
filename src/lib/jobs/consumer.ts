import type { JobMessage } from "./types";

// Runs in the Worker's `queue` handler (see worker.ts at the repo root).
export async function handleJobBatch(
  batch: MessageBatch<JobMessage>,
  env: CloudflareEnv,
): Promise<void> {
  for (const msg of batch.messages) {
    try {
      switch (msg.body.type) {
        case "health.ping":
          await env.KV.put("health:last_job", msg.body.sentAt, {
            expirationTtl: 3600,
          });
          break;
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
}
