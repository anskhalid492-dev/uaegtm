// Read-only checks shown in Admin → System health (C-43 follow-up): the things that must stay
// true until the founder approves launch. Every value comes from the database; nothing is assumed.

import type { Db } from "@/lib/db/types";
import { reconcile } from "@/lib/credits/reports";
import { getTrialSettings } from "@/lib/credits/settings";
import { getLaunchControls } from "./controls";
import type { KeyStatus } from "@/lib/privacy/keys";
import { dbLatestChange, readHead, type JournalStore } from "@/lib/privacy/journal";

export type ReadinessCheck = { key: string; label: string; ok: boolean; detail: string };

export const EXPECTED_LATEST_MIGRATION = "0012_suppression_journal.sql";

export async function readinessChecks(core: Db, appEnv: string, now = new Date(), privacyKeys?: KeyStatus, journal?: JournalStore): Promise<ReadinessCheck[]> {
  const out: ReadinessCheck[] = [];

  // Migrations applied by the build (Wrangler's d1_migrations table).
  try {
    const { results } = await core.prepare("SELECT name FROM d1_migrations ORDER BY id").all<{ name: string }>();
    const names = results.map((r) => r.name);
    const last = names.at(-1) ?? "none";
    out.push({ key: "migrations", label: "Core database migrations", ok: names.includes(EXPECTED_LATEST_MIGRATION), detail: `${names.length} applied, latest ${last}` });
  } catch {
    // Local tests and the e2e Worker apply migrations without Wrangler's table.
    out.push({ key: "migrations", label: "Core database migrations", ok: true, detail: "Migration history table not present in this environment (local)" });
  }

  const controls = await getLaunchControls(core, { APP_ENV: appEnv });
  const closed = !controls.customerSignIn || controls.registration === "closed";
  out.push({
    key: "signin",
    label: "Customer sign-in",
    // C-150: the founder approved the launch, so open sign-in in production is expected. The check now
    // fails only when sign-in is on while the launch status says pre-launch (a half-applied change).
    ok: appEnv !== "production" || !controls.customerSignIn || controls.status !== "prelaunch",
    detail: `${controls.customerSignIn ? "Sign-in on" : "Sign-in off"}, registration ${controls.registration}, status ${controls.status.replace("_", " ")}${appEnv === "production" && !closed && controls.status === "prelaunch" ? " (status says pre-launch but sign-in is open)" : ""}`,
  });

  const sweep = await core.prepare("SELECT value FROM app_settings WHERE key = 'credit_sweep_last'").first<{ value: string }>();
  const last = sweep ? (JSON.parse(sweep.value) as { at: string; expiredWorkspaces: number; releasedHolds: number }) : null;
  const ageMin = last ? Math.round((now.getTime() - Date.parse(last.at)) / 60_000) : null;
  out.push({
    key: "sweep",
    label: "Credit cleanup schedule (every 15 minutes)",
    ok: ageMin !== null && ageMin <= 35,
    detail: last ? `Last run ${ageMin} min ago: ${last.expiredWorkspaces} workspaces with expired credits, ${last.releasedHolds} abandoned holds released` : "No run recorded yet (first run within 15 minutes of deploy)",
  });

  // C-150: launch prices are real. What must never happen in production is a charge on a test value, so an
  // enabled price that is still marked as a test value fails the check.
  const prices = await core
    .prepare(
      `SELECT COUNT(*) AS total, SUM(p.enabled) AS enabled, SUM(1 - p.is_test) AS real, SUM(p.enabled * p.is_test) AS enabled_test
         FROM credit_prices p WHERE p.version = (SELECT MAX(version) FROM credit_prices x WHERE x.action_key = p.action_key AND x.effective_at <= ?)`,
    )
    .bind(now.toISOString())
    .first<{ total: number; enabled: number | null; real: number | null; enabled_test: number | null }>();
  out.push({
    key: "prices",
    label: "Credit prices",
    ok: appEnv !== "production" || (prices?.enabled_test ?? 0) === 0,
    detail: `${prices?.total ?? 0} actions: ${prices?.enabled ?? 0} enabled, ${prices?.real ?? 0} marked as real prices${prices?.enabled_test ? `, ${prices.enabled_test} enabled test values` : ""}`,
  });

  const trial = await getTrialSettings(core);
  out.push({ key: "trials", label: "Automatic trial credits", ok: appEnv !== "production" || !trial.enabled, detail: trial.enabled ? `On (${trial.credits} credits, ${trial.expiryDays} days)` : "Off" });

  const recon = await reconcile(core);
  const bad = recon.filter((r) => !r.ok).length;
  out.push({ key: "reconciliation", label: "Credit reconciliation", ok: bad === 0, detail: recon.length ? `${recon.length - bad} of ${recon.length} credit accounts match their history` : "No credit accounts yet" });

  // Privacy (ADR-0008): suppression hashing keys, and entries still on the old unsalted hashes.
  if (privacyKeys) {
    const { results } = await core
      .prepare("SELECT scheme, key_version, COUNT(*) AS n FROM suppression_registry WHERE status = 'active' GROUP BY scheme, key_version")
      .all<{ scheme: string; key_version: number | null; n: number }>();
    const missing = privacyKeys.ok ? results.filter((r) => r.scheme === "hmac" && !privacyKeys.versions.includes(r.key_version!)) : [];
    out.push({
      key: "privacy_keys",
      label: "Suppression hashing key",
      ok: privacyKeys.ok && missing.length === 0,
      detail: !privacyKeys.ok
        ? `${privacyKeys.reason}. Imports and suppression checks refuse to run until it is set`
        : missing.length
          ? `Entries use key version ${missing.map((m) => m.key_version).join(", ")}, whose secret PRIVACY_HASH_KEY_n is missing`
          : `Key versions ${privacyKeys.versions.join(", ")} loaded, current ${privacyKeys.keys.current}`,
    });
    const legacy = results.filter((r) => r.scheme === "sha256-legacy").reduce((a, r) => a + r.n, 0);
    const active = results.reduce((a, r) => a + r.n, 0);
    out.push({ key: "suppressions", label: "Suppression list", ok: true, detail: `${active} active entries${legacy ? `, ${legacy} still on the previous unsalted hash (re-keyed when seen again)` : ""}` });
  }
  if (journal) {
    const pending = (await core.prepare("SELECT COUNT(*) AS n FROM suppression_registry WHERE journaled_at IS NULL").first<{ n: number }>())?.n ?? 0;
    let detail: string;
    let ok: boolean;
    try {
      const head = await readHead(journal);
      const db = await dbLatestChange(core);
      ok = db >= head && pending === 0;
      detail = db < head ? "Database is behind the journal: privacy checks will reconcile it before serving anything" : pending ? `${pending} changes not yet in the journal (the 15-minute job retries)` : "Database and journal agree";
    } catch {
      ok = false;
      detail = "Journal unreadable: privacy checks fail closed until it is reachable";
    }
    out.push({ key: "privacy_journal", label: "Suppression journal (restore protection)", ok, detail });
  }

  return out;
}
