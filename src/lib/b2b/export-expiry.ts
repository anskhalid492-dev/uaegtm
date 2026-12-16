// Kept apart from exports.ts so the Worker's cron handler imports only this (no app modules).
import type { Db } from "@/lib/db/types";

/**
 * 15-minute cron: deletes record id lists past their window (C-57 §1) and marks downloads whose
 * lease ran out without an ending (the Worker stopped) as interrupted (never completed).
 */
export async function expireExports(
  core: Db,
  now = new Date(),
): Promise<{ expired: number; interrupted: number }> {
  const at = now.toISOString();
  const [e, d] = await core.batch([
    core
      .prepare(
        "UPDATE exports SET record_ids = NULL, status = 'expired' WHERE status <> 'expired' AND valid_until <= ? RETURNING id",
      )
      .bind(at),
    core
      .prepare(
        "UPDATE export_downloads SET outcome = 'interrupted', ended_at = lease_until WHERE outcome = 'streaming' AND lease_until <= ? RETURNING id",
      )
      .bind(at),
  ]);
  return {
    expired: e.results?.length ?? 0,
    interrupted: d.results?.length ?? 0,
  };
}
