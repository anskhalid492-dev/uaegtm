// Nightly: delete expired customer sessions, used/expired sign-in tokens and stale rate-limit rows.
import type { Db } from "@/lib/db/types";

export async function cleanupAuth(db: Db, now = new Date()): Promise<{ sessions: number; verifications: number; rateLimits: number }> {
  const iso = now.toISOString();
  const dayAgoMs = now.getTime() - 24 * 60 * 60 * 1000;
  const [s, v, r] = await db.batch([
    db.prepare(`DELETE FROM "session" WHERE "expiresAt" < ?`).bind(iso),
    db.prepare(`DELETE FROM "verification" WHERE "expiresAt" < ?`).bind(iso),
    db.prepare(`DELETE FROM "rateLimit" WHERE "lastRequest" < ?`).bind(dayAgoMs),
  ]);
  return { sessions: s.meta.changes ?? 0, verifications: v.meta.changes ?? 0, rateLimits: r.meta.changes ?? 0 };
}
