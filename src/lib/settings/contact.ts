// Official contact address (support + privacy), edited in Admin → System → General settings.
// One place for it: privacy pages, request forms, system emails (Reply-To), policies and support
// pages all read it from here instead of hardcoding an address.

import { auditStatement } from "@/lib/audit/log";
import { nowIso, type Db } from "@/lib/db/types";

export const DEFAULT_CONTACT_EMAIL = "hello@uaegtm.com";
const KEY = "contact_email";
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateContactEmail(raw: unknown): string | { error: string } {
  const v = typeof raw === "string" ? raw.trim().toLowerCase() : "";
  if (!EMAIL.test(v) || v.length > 254) return { error: "Enter a valid email address." };
  // Mail to this address must be receivable: the root domain only accepts mail once Email Routing is set up,
  // and send.uaegtm.com is for sending only.
  if (v.endsWith("@send.uaegtm.com")) return { error: "send.uaegtm.com only sends mail; use an address that can receive replies." };
  return v;
}

export async function getContactEmail(core: Db): Promise<string> {
  try {
    const row = await core.prepare("SELECT value FROM app_settings WHERE key = ?").bind(KEY).first<{ value: string }>();
    const v = row ? validateContactEmail(JSON.parse(row.value)) : DEFAULT_CONTACT_EMAIL;
    return typeof v === "string" ? v : DEFAULT_CONTACT_EMAIL;
  } catch {
    return DEFAULT_CONTACT_EMAIL;
  }
}

export async function saveContactEmail(core: Db, raw: unknown, actor: { email: string; ip?: string | null }): Promise<{ ok: true; email: string } | { ok: false; error: string }> {
  const v = validateContactEmail(raw);
  if (typeof v !== "string") return { ok: false, error: v.error };
  const before = await getContactEmail(core);
  const at = nowIso();
  await core.batch([
    core
      .prepare("INSERT INTO app_settings (key, value, updated_at, updated_by) VALUES (?, ?, ?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at, updated_by = excluded.updated_by")
      .bind(KEY, JSON.stringify(v), at, actor.email),
    auditStatement(core, { actor: actor.email, action: "settings.contact_email_changed", targetType: "settings", targetId: KEY, ip: actor.ip, detail: { from: before, to: v } }, at),
  ]);
  return { ok: true, email: v };
}
