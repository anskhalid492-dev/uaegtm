// System email content in the core DB (C-140): published overrides, drafts, versions and switches.
// Every admin change is one batch with its audit entry. Mandatory templates can't be switched off.
import { auditStatement } from "@/lib/audit/log";
import { nowIso, type Db } from "@/lib/db/types";
import { contentProblems } from "./render";
import { TEMPLATES, templateFor, type Content, type Template } from "./templates";

export type Stored = { id: string; enabled: number; published: string | null; draft: string | null; version: number; updated_at: string; updated_by: string };
export type Effective = { template: Template; content: Content; enabled: boolean; version: number; draft: Content | null; updatedAt: string | null; updatedBy: string | null };

const FIELDS: (keyof Content)[] = ["subject", "preheader", "heading", "body", "ctaLabel", "ctaTarget", "footer"];
const LIMITS: Record<keyof Content, number> = { subject: 200, preheader: 200, heading: 160, body: 4000, ctaLabel: 40, ctaTarget: 300, footer: 400 };

function parse(json: string | null): Content | null {
  if (!json) return null;
  try {
    const o = JSON.parse(json) as Record<string, unknown>;
    return Object.fromEntries(FIELDS.map((f) => [f, typeof o[f] === "string" ? o[f] : ""])) as Content;
  } catch {
    return null;
  }
}

const effective = (t: Template, row: Stored | undefined): Effective => ({
  template: t,
  content: parse(row?.published ?? null) ?? t.defaults,
  enabled: t.mandatory || (row ? row.enabled === 1 : true),
  version: row?.version ?? 0,
  draft: parse(row?.draft ?? null),
  updatedAt: row?.updated_at ?? null,
  updatedBy: row?.updated_by ?? null,
});

export async function loadTemplate(core: Db, id: string): Promise<Effective | null> {
  const t = templateFor(id);
  if (!t) return null;
  const row = await core.prepare("SELECT * FROM email_templates WHERE id = ?").bind(id).first<Stored>().catch(() => null);
  return effective(t, row ?? undefined);
}

export async function loadAll(core: Db): Promise<Effective[]> {
  const { results } = await core.prepare("SELECT * FROM email_templates").all<Stored>();
  const by = new Map(results.map((r) => [r.id, r]));
  return TEMPLATES.map((t) => effective(t, by.get(t.id)));
}

/** Validates admin-submitted content: known fields, lengths, variables and the button link. */
export function cleanContent(t: Template, raw: unknown): { ok: true; content: Content } | { ok: false; errors: string[] } {
  const o = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const c = Object.fromEntries(FIELDS.map((f) => [f, typeof o[f] === "string" ? (o[f] as string).replace(/\r\n/g, "\n").trim().slice(0, LIMITS[f]) : ""])) as Content;
  if (/<[a-z!/]/i.test(Object.values(c).join(" "))) return { ok: false, errors: ["HTML isn't allowed. Use **bold** and blank lines between paragraphs."] };
  const errors = contentProblems(t, c);
  return errors.length ? { ok: false, errors } : { ok: true, content: c };
}

type Fail = { ok: false; status: number; error: string };
const fail = (status: number, error: string): Fail => ({ ok: false, status, error });

async function ensureRow(core: Db, id: string, admin: string, at: string) {
  await core.prepare("INSERT OR IGNORE INTO email_templates (id, enabled, version, updated_at, updated_by) VALUES (?, 1, 0, ?, ?)").bind(id, at, admin).run();
}

export async function saveDraft(core: Db, admin: string, id: string, raw: unknown): Promise<{ ok: true } | Fail | { ok: false; status: 400; error: string; errors: string[] }> {
  const t = templateFor(id);
  if (!t) return fail(404, "Template not found.");
  const c = cleanContent(t, raw);
  if (!c.ok) return { ok: false, status: 400, error: c.errors[0], errors: c.errors };
  const at = nowIso();
  await ensureRow(core, id, admin, at);
  await core.batch([
    core.prepare("UPDATE email_templates SET draft = ?, updated_at = ?, updated_by = ? WHERE id = ?").bind(JSON.stringify(c.content), at, admin, id),
    auditStatement(core, { actor: admin, action: "email.draft_saved", targetType: "email_template", targetId: id }, at),
  ]);
  return { ok: true };
}

/** Publishes the submitted content as a new version (and clears the draft). */
export async function publish(core: Db, admin: string, id: string, raw: unknown, note?: string): Promise<{ ok: true; version: number } | Fail | { ok: false; status: 400; error: string; errors: string[] }> {
  const t = templateFor(id);
  if (!t) return fail(404, "Template not found.");
  const c = cleanContent(t, raw);
  if (!c.ok) return { ok: false, status: 400, error: c.errors[0], errors: c.errors };
  const at = nowIso();
  await ensureRow(core, id, admin, at);
  const cur = await core.prepare("SELECT version FROM email_templates WHERE id = ?").bind(id).first<{ version: number }>();
  const version = (cur?.version ?? 0) + 1;
  const json = JSON.stringify(c.content);
  await core.batch([
    core.prepare("UPDATE email_templates SET published = ?, draft = NULL, version = ?, updated_at = ?, updated_by = ? WHERE id = ? AND version = ?").bind(json, version, at, admin, id, version - 1),
    core.prepare("INSERT INTO email_template_revisions (id, template_id, version, content, published_by, note, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)").bind(`etr_${crypto.randomUUID().replace(/-/g, "").slice(0, 20)}`, id, version, json, admin, note?.slice(0, 200) || null, at),
    auditStatement(core, { actor: admin, action: "email.published", targetType: "email_template", targetId: id, detail: { version } }, at),
  ]);
  return { ok: true, version };
}

export async function revisions(core: Db, id: string) {
  const { results } = await core.prepare("SELECT version, content, published_by, note, created_at FROM email_template_revisions WHERE template_id = ? ORDER BY version DESC LIMIT 30").bind(id).all<{ version: number; content: string; published_by: string; note: string | null; created_at: string }>();
  return results.map((r) => ({ version: r.version, content: parse(r.content)!, by: r.published_by, note: r.note, at: r.created_at }));
}

/** Restoring publishes an earlier version's content as a new version (history is never rewritten). */
export async function restore(core: Db, admin: string, id: string, version: number) {
  const r = await core.prepare("SELECT content FROM email_template_revisions WHERE template_id = ? AND version = ?").bind(id, version).first<{ content: string }>();
  if (!r) return fail(404, "That version doesn't exist.");
  return publish(core, admin, id, parse(r.content), `Restored version ${version}`);
}

/** Back to the coded defaults, as a new version. */
export async function resetToDefaults(core: Db, admin: string, id: string) {
  const t = templateFor(id);
  if (!t) return fail(404, "Template not found.");
  return publish(core, admin, id, t.defaults, "Reset to the default content");
}

export async function setEnabled(core: Db, admin: string, id: string, enabled: boolean): Promise<{ ok: true } | Fail> {
  const t = templateFor(id);
  if (!t) return fail(404, "Template not found.");
  if (t.mandatory && !enabled) return fail(409, "This email is required for sign-in, security, account status or payments, so it can't be switched off.");
  const at = nowIso();
  await ensureRow(core, id, admin, at);
  await core.batch([
    core.prepare("UPDATE email_templates SET enabled = ?, updated_at = ?, updated_by = ? WHERE id = ?").bind(enabled ? 1 : 0, at, admin, id),
    auditStatement(core, { actor: admin, action: enabled ? "email.enabled" : "email.disabled", targetType: "email_template", targetId: id }, at),
  ]);
  return { ok: true };
}
