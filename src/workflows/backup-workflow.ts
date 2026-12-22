// Cloudflare Workflow for database backups and restore drills.
// Started nightly by the cron trigger (worker.ts) and on demand from the admin.

import { WorkflowEntrypoint, type WorkflowEvent, type WorkflowStep } from "cloudflare:workers";
import { getAppEnv } from "../lib/app-env";
import { applyRetention, backupKey, copyDump, createRun, DATABASE_LABELS, exportDatabase, failureEmail, getRun, markFailed, markSucceeded, REQUIRED_DATABASES, workersBody, workersHasher, type BackupBucket, type DatabaseName } from "../lib/backups/backup";
import { backupConfig, type BackupEnvLike } from "../lib/backups/config";
import { emptyDrillDatabase, finishDrill, startImport, verifyCounts, waitForImport } from "../lib/backups/drill";
import { getBackupSettings } from "../lib/backups/settings";
import type { Db } from "../lib/db/types";
import { sendEmail, type EmailEnv } from "../lib/email";

/** Workers' fetch must be called with the global `this`; wrapping it makes that impossible to get wrong. */
const globalFetch: typeof fetch = (input, init) => fetch(input, init);

type Env = BackupEnvLike & EmailEnv & { DB: Db; FILES: BackupBucket; ADMIN_EMAILS?: string; PUBLIC_ADMIN_URL?: string };
export type BackupParams =
  | { kind: "backup"; trigger: "scheduled" | "manual"; actor: string; databases?: DatabaseName[] }
  | { kind: "drill"; drillId: string; backupId: string };

/** Cleanup paces itself and resumes where it stopped; retries are few, spaced out, and never rapid. */
const CLEANUP_STEP = { retries: { limit: 3, delay: "30 seconds", backoff: "exponential" }, timeout: "15 minutes" } as const;
const LONG_STEP = { retries: { limit: 2, delay: "1 minute", backoff: "linear" }, timeout: "15 minutes" } as const;
const message = (e: unknown) => (e instanceof Error ? e.message : "Unknown error");

export class BackupWorkflow extends WorkflowEntrypoint<Env, BackupParams> {
  async run(event: WorkflowEvent<BackupParams>, step: WorkflowStep) {
    const env = this.env;
    const p = event.payload;
    if (p.kind === "drill") return this.drill(p, step);

    const settings = await step.do("settings", () => getBackupSettings(env.DB, getAppEnv(env as { APP_ENV?: string })));
    if (p.trigger === "scheduled" && !settings.enabled) return;
    // Default: every database this environment has (identity only where it exists).
    const configured = backupConfig(env);
    const databases = p.databases?.length ? p.databases : configured.ok ? configured.databases : [...REQUIRED_DATABASES];
    const failedRuns: string[] = [];

    for (const db of databases) {
      const runId = await step.do(`start ${db}`, () => createRun(env.DB, db, p.trigger, p.actor));
      try {
        const cfg = backupConfig(env);
        if (!cfg.ok) throw new Error(`Backups aren't set up in this environment. Missing: ${cfg.missing.join(", ")}.`);
        const id = cfg.ids[db];
        if (!id) throw new Error(`This environment has no ${DATABASE_LABELS[db]} database id in D1_DATABASE_IDS.`);
        const url = await step.do(`export ${db}`, LONG_STEP, () => exportDatabase(cfg.api, id));
        await step.do(`copy ${db}`, LONG_STEP, async () => {
          const run = await getRun(env.DB, runId);
          const key = backupKey(getAppEnv(env), db, run!.startedAt, runId);
          const r = await copyDump({ fetchFn: globalFetch, bucket: env.FILES, hasher: workersHasher, body: workersBody }, url, key);
          await markSucceeded(env.DB, runId, { r2Key: key, ...r });
          return r.sizeBytes;
        });
      } catch (e) {
        failedRuns.push(runId);
        await step.do(`fail ${db}`, () => markFailed(env.DB, runId, message(e)));
      }
    }

    await step.do("retention", () => applyRetention(env.DB, env.FILES, settings));

    if (failedRuns.length) {
      await step.do("alert", async () => {
        const runs = (await Promise.all(failedRuns.map((id) => getRun(env.DB, id)))).filter((r) => r !== null);
        const to = (env.ADMIN_EMAILS ?? "").split(",").map((s) => s.trim()).filter(Boolean);
        if (!to.length) return "no recipients";
        const mail = failureEmail(getAppEnv(env), runs, `${env.PUBLIC_ADMIN_URL ?? ""}/admin/backups`);
        const sent = await sendEmail(env, { to, ...mail });
        return sent.ok ? "sent" : `not sent: ${sent.error}`;
      });
    }
  }

  private async drill(p: Extract<BackupParams, { kind: "drill" }>, step: WorkflowStep) {
    const env = this.env;
    try {
      const cfg = backupConfig(env);
      if (!cfg.ok) throw new Error(`Backups aren't set up. Missing: ${cfg.missing.join(", ")}.`);
      if (!cfg.drill) throw new Error("No restore drill database is configured (RESTORE_DRILL_DB, RESTORE_DRILL_DB_ID).");
      const drill = cfg.drill;
      const backup = await step.do("load", async () => {
        const b = await getRun(env.DB, p.backupId);
        if (!b?.r2Key || !b.tables) throw new Error("The backup isn't available.");
        return { r2Key: b.r2Key, tables: b.tables };
      });
      await step.do("empty drill database", CLEANUP_STEP, () => emptyDrillDatabase(drill.db)); // stats visible per step
      const first = await step.do("upload", LONG_STEP, () => startImport({ api: cfg.api, bucket: env.FILES, hasher: workersHasher, fetchFn: globalFetch }, drill.id, backup.r2Key));
      await step.do("import", LONG_STEP, async () => {
        await waitForImport(cfg.api, drill.id, first);
        return true;
      });
      await step.do("verify", async () => {
        const r = await verifyCounts(drill.db, backup.tables);
        const error = r.passed
          ? undefined
          : r.brokenReferences > 0
            ? `${r.brokenReferences} restored row(s) point at rows that don't exist (foreign key check).`
            : "Row counts after the restore don't match the backup.";
        await finishDrill(env.DB, p.drillId, { passed: r.passed, detail: r.detail, error });
        return r.passed;
      });
    } catch (e) {
      await step.do("fail", () => finishDrill(env.DB, p.drillId, { passed: false, error: message(e) }));
    }
  }
}
