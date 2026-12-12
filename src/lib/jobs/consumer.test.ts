import { describe, expect, it, vi } from "vitest";
import { handleJobBatch } from "./consumer";
import type { JobMessage } from "./types";

function msg(body: JobMessage) {
  return { id: Math.random().toString(36), body, ack: vi.fn(), retry: vi.fn() };
}

function env() {
  const put = vi.fn(async () => {});
  return { put, env: { KV: { put } } as unknown as CloudflareEnv };
}

describe("handleJobBatch", () => {
  it("acks health pings and writes the marker once per batch with the latest time", async () => {
    const { put, env: e } = env();
    const a = msg({ type: "health.ping", sentAt: "2026-12-12T10:00:00.000Z" });
    const b = msg({ type: "health.ping", sentAt: "2026-12-12T10:00:05.000Z" });
    await handleJobBatch({ messages: [a, b] } as unknown as MessageBatch<JobMessage>, e);
    expect(a.ack).toHaveBeenCalled();
    expect(b.ack).toHaveBeenCalled();
    expect(put).toHaveBeenCalledOnce();
    expect(put).toHaveBeenCalledWith("health:last_job", "2026-12-12T10:00:05.000Z", { expirationTtl: 3600 });
  });

  it("does not lose unimplemented jobs: they are retried, not acked", async () => {
    const { env: e } = env();
    const m = msg({ type: "enrich.company", companyId: "c1" });
    await handleJobBatch({ messages: [m] } as unknown as MessageBatch<JobMessage>, e);
    expect(m.ack).not.toHaveBeenCalled();
    expect(m.retry).toHaveBeenCalledWith({ delaySeconds: 300 });
  });

  it("does not fail the batch if the health marker write fails", async () => {
    const put = vi.fn(async () => {
      throw new Error("429");
    });
    const m = msg({ type: "health.ping", sentAt: "2026-12-12T10:00:00.000Z" });
    await expect(
      handleJobBatch({ messages: [m] } as unknown as MessageBatch<JobMessage>, { KV: { put } } as unknown as CloudflareEnv),
    ).resolves.toBeUndefined();
    expect(m.ack).toHaveBeenCalled();
  });
});
