// Which backup settings this environment has. Missing pieces are named (never their values).

import type { Db } from "../db/types";
import { DATABASES, type DatabaseName } from "./backup";
import { cloudflareD1Api, type D1Api } from "./d1-api";

export type BackupEnvLike = {
  CF_API_TOKEN?: string;
  CF_ACCOUNT_ID?: string;
  D1_DATABASE_IDS?: unknown;
  RESTORE_DRILL_DB?: Db;
  RESTORE_DRILL_DB_ID?: string;
};

export type BackupConfig =
  | { ok: true; api: D1Api; ids: Record<DatabaseName, string>; drill: { db: Db; id: string } | null }
  | { ok: false; missing: string[] };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export function databaseIds(raw: unknown): Record<DatabaseName, string> | null {
  let v = raw;
  if (typeof v === "string") {
    try {
      v = JSON.parse(v);
    } catch {
      return null;
    }
  }
  if (!v || typeof v !== "object") return null;
  const o = v as Record<string, unknown>;
  return DATABASES.every((d) => typeof o[d] === "string" && UUID.test(o[d] as string)) ? (o as Record<DatabaseName, string>) : null;
}

export function backupConfig(env: BackupEnvLike, fetchFn?: typeof fetch): BackupConfig {
  const missing: string[] = [];
  if (!env.CF_API_TOKEN?.trim()) missing.push("CF_API_TOKEN (secret)");
  if (!/^[0-9a-f]{32}$/.test(env.CF_ACCOUNT_ID?.trim() ?? "")) missing.push("CF_ACCOUNT_ID");
  const ids = databaseIds(env.D1_DATABASE_IDS);
  if (!ids) missing.push("D1_DATABASE_IDS");
  if (missing.length) return { ok: false, missing };
  const drillOk = env.RESTORE_DRILL_DB && UUID.test(env.RESTORE_DRILL_DB_ID ?? "");
  // The drill database must never be one of the live databases.
  const drill = drillOk && !Object.values(ids!).includes(env.RESTORE_DRILL_DB_ID!) ? { db: env.RESTORE_DRILL_DB!, id: env.RESTORE_DRILL_DB_ID! } : null;
  return { ok: true, api: cloudflareD1Api(env.CF_ACCOUNT_ID!.trim(), env.CF_API_TOKEN!.trim(), fetchFn), ids: ids!, drill };
}
