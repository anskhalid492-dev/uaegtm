// The last AI provider failure, for Admin → AI integrations (2026-12-25: a customer saw "couldn't reach the AI
// provider" while Gemini was connected, with no way to see why). Holds the provider, model, failure code and
// the provider's short error text only: never the key, the customer's message or the answer. Kept 7 days.
export type KvLike = { get(key: string): Promise<string | null>; put(key: string, value: string, opts?: { expirationTtl?: number }): Promise<void> };
export type AiFailureRecord = { at: string; feature: "habibi" | "research"; provider: string; model: string; code: string; detail: string | null };

const KEY = "ai:last_failure";

export async function recordAiFailure(kv: KvLike | undefined, r: Omit<AiFailureRecord, "at">, now = new Date()) {
  if (!kv) return;
  try {
    await kv.put(KEY, JSON.stringify({ ...r, at: now.toISOString() }), { expirationTtl: 7 * 86_400 });
  } catch {
    /* diagnostics must never break Habibi */
  }
}

export async function lastAiFailure(kv: KvLike | undefined): Promise<AiFailureRecord | null> {
  if (!kv) return null;
  try {
    const v = await kv.get(KEY);
    return v ? (JSON.parse(v) as AiFailureRecord) : null;
  } catch {
    return null;
  }
}
