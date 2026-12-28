import { beforeEach, describe, expect, it } from "vitest";
import { auditActors, listAudit, writeAudit } from "./audit/log";
import { createTestDb } from "./db/sqlite-d1.testutil";
import type { Db } from "./db/types";
import { validateSourceInput, type SourceInput } from "./data-sources/model";
import { createSource, getSource, listSources, updateSource } from "./data-sources/repo";
import { createJob, getJobEvents, listJobs, transitionJob } from "./imports/repo";
import { canTransition, IMPORT_STATUSES, isFinal } from "./imports/state";

const admin = { email: "support@munchreach.com", ip: "203.0.113.7" };

const input = (over: Partial<SourceInput> = {}): SourceInput => ({
  name: "Dubai fitness studios",
  product: "local",
  description: null,
  owner: "UAEGTM data team",
  collectionMethod: "Compiled by the team from business listings.",
  collectedOn: "2026-11-30",
  usagePermission: "pending",
  usageNotes: null,
  publishAllowed: false,
  refreshCadence: "quarterly",
  status: "active",
  ...over,
});

let db: Db & { raw: import("node:sqlite").DatabaseSync };
beforeEach(() => {
  db = createTestDb();
});

describe("migrations", () => {
  it("leaves only the core tables and seeds the seven emirates", async () => {
    const { results } = await db
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name")
      .all<{ name: string }>();
    expect(results.map((r) => r.name)).toEqual([
      "account", // customer sign-in (0006, Better Auth)
      "admin_audit_log",
      "admin_change_guard", // workspace management (0032)
      "admin_notes", // workspaces (0008)
      "app_settings",
      "backup_runs",
      "billing_disputes", // 0021
      "billing_events", // 0021
      "billing_orders", // 0021
      "billing_packs", // 0021
      "billing_payments", // 0021
      "billing_prices", // 0021
      "billing_refunds", // 0021
      "billing_review_decisions", // 0021
      "billing_reviews", // 0021
      "blog_articles", // 0045
      "blog_authors", // 0045
      "blog_categories", // 0045
      "blog_media", // 0045
      "blog_redirects", // 0045
      "blog_revisions", // 0045
      "blog_tags", // 0045
      "category_mappings", // 0013
      "credit_accounts", // credits (0009)
      "credit_actions",
      "credit_failures",
      "credit_holds",
      "credit_ledger",
      "credit_limit_history", // 0037
      "credit_lot_moves",
      "credit_lots",
      "credit_member_limits",
      "credit_member_usage",
      "credit_prices",
      "credit_shortfalls",
      "credit_workspace_limits", // 0032
      "credit_workspace_owner_limits", // 0037
      "credit_workspace_usage", // 0032
      "customer_access", // launch controls access list (0007)
      "customer_profiles",
      "data_sources",
      "dataset_checks", // 0013
      "email_log", // system emails (0044)
      "email_template_revisions", // 0044
      "email_templates", // 0044
      "email_verification_events", // 0026
      "email_verifications", // 0026
      "emirates",
      "export_deliveries", // Google Sheets delivery (0034)
      "export_downloads", // 0019
      "exports", // 0019
      "geo_aliases", // 0013
      "geo_places", // 0013
      "google_connections", // Google Sheets (0034)
      "habibi_research", // 0038
      "help_articles", // 0039
      "help_categories", // 0039
      "help_feedback", // 0039
      "help_media", // 0039
      "help_revisions", // 0039
      "import_file_parts",
      "import_files",
      "import_job_events",
      "import_jobs",
      "invitations",
      "lead_notes", // lead notes (0028, C-85)
      "leads", // lead tracking (0028, C-85)
      "list_items", // 0018
      "lists", // 0018
      "mapping_templates",
      "mcp_connections", // 0033
      "mcp_tool_calls", // 0033
      "notification_log", // 0027
      "press_cases", // 0047
      "press_facts", // 0047
      "press_items", // 0047
      "press_packages", // 0047
      "press_products", // 0047
      "press_texts", // 0047
      "privacy_guard", // 0011
      "rateLimit",
      "reference_sources", // 0013
      "restore_drills",
      "review_items", // 0013
      "saved_searches", // C-71 (0023)
      "seo_audit_runs", // 0046
      "seo_issues", // 0046
      "seo_keywords", // 0046
      "seo_overlap_reviews", // 0046
      "seo_overrides", // 0046
      "seo_page_facts", // 0046
      "seo_redirect_history", // 0046
      "seo_redirects", // 0046
      "session",
      "source_field_classes", // 0013
      "support_attachments", // 0035
      "support_messages", // 0035
      "support_tickets", // 0035
      "suppression_events", // 0011
      "suppression_registry", // 0011 (replaces suppressions)
      "taxonomy_aliases", // 0014
      "taxonomy_history", // 0014
      "taxonomy_nodes", // 0013
      "terms_acceptances", // 0050
      "trial_attempts",
      "unlocks",
      "user",
      "user_preferences", // 0025
      "verification",
      "workspace_events",
      "workspace_members",
      "workspace_policies", // 0027
      "workspace_preferences", // onboarding v2 (0030)
      "workspaces",
    ]);
    const { results: em } = await db.prepare("SELECT code, name_en FROM emirates ORDER BY sort_order").all<{ code: string; name_en: string }>();
    expect(em.map((e) => e.name_en)).toEqual(["Abu Dhabi", "Dubai", "Sharjah", "Ajman", "Umm Al Quwain", "Ras Al Khaimah", "Fujairah"]);
  });

  it("refuses publishing without approved usage, even bypassing the app", async () => {
    const res = await createSource(db, input(), admin);
    if (!res.ok) throw new Error("create failed");
    expect(() => db.raw.exec(`UPDATE data_sources SET publish_allowed = 1 WHERE id = '${res.source.id}'`)).toThrow(/CHECK/);
  });
});

describe("validateSourceInput", () => {
  const today = "2026-12-12";
  it("accepts a complete source and normalises blanks to null", () => {
    const r = validateSourceInput({ ...input(), description: "  ", name: "  Dubai fitness  " }, today);
    expect(r.ok && r.value.name).toBe("Dubai fitness");
    expect(r.ok && r.value.description).toBeNull();
  });

  it("explains every invalid field", () => {
    const r = validateSourceInput(
      { ...input(), name: "", owner: "", collectionMethod: "", product: "x", collectedOn: "2027-01-01", refreshCadence: "daily" },
      today,
    );
    expect(r.ok).toBe(false);
    if (!r.ok) expect(Object.keys(r.errors).sort()).toEqual(["collectedOn", "collectionMethod", "name", "owner", "product", "refreshCadence"]);
  });

  it("rejects impossible dates and publishing without approval", () => {
    expect(validateSourceInput({ ...input(), collectedOn: "2026-02-30" }, today).ok).toBe(false);
    const r = validateSourceInput({ ...input(), publishAllowed: true }, today);
    expect(!r.ok && r.errors.publishAllowed).toMatch(/approved/);
    expect(validateSourceInput({ ...input(), publishAllowed: true, usagePermission: "approved" }, today).ok).toBe(true);
    expect(validateSourceInput(null, today).ok).toBe(false);
  });
});

describe("data sources", () => {
  it("creates, lists and audits", async () => {
    const res = await createSource(db, input(), admin);
    expect(res.ok).toBe(true);
    const list = await listSources(db);
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ name: "Dubai fitness studios", publishAllowed: false, importCount: 0, createdBy: admin.email });
    const { rows } = await listAudit(db);
    expect(rows[0]).toMatchObject({ action: "data_source.created", actor: admin.email, target_type: "data_source", ip: admin.ip });
  });

  it("refuses duplicate names regardless of case", async () => {
    await createSource(db, input(), admin);
    const dup = await createSource(db, input({ name: "DUBAI FITNESS STUDIOS" }), admin);
    expect(dup).toMatchObject({ ok: false, status: 409 });
  });

  it("updates with change tracking, and rejects stale edits and product changes", async () => {
    const created = await createSource(db, input(), admin);
    if (!created.ok) throw new Error();
    const { id, version } = created.source;

    const upd = await updateSource(db, id, input({ usagePermission: "approved", publishAllowed: true }), version, admin);
    expect(upd.ok && upd.source.publishAllowed).toBe(true);
    const { rows } = await listAudit(db);
    expect(rows[0].action).toBe("data_source.updated");
    expect(JSON.parse(rows[0].detail!)).toEqual({ changed: ["usagePermission", "publishAllowed"] });

    // The form was loaded before that save → conflict, nothing written.
    expect(await updateSource(db, id, input({ owner: "Someone" }), version, admin)).toMatchObject({ ok: false, status: 409 });
    const fresh = (await getSource(db, id))!;
    expect(await updateSource(db, id, input({ product: "b2b" }), fresh.version, admin)).toMatchObject({ ok: false, status: 400 });
    expect(await updateSource(db, "missing", input(), fresh.version, admin)).toMatchObject({ ok: false, status: 404 });
    expect((await listAudit(db)).rows).toHaveLength(2);
  });

  it("does nothing (and logs nothing) when nothing changed", async () => {
    const c = await createSource(db, input(), admin);
    if (!c.ok) throw new Error();
    await updateSource(db, c.source.id, input(), c.source.version, admin);
    expect((await listAudit(db)).rows).toHaveLength(1);
  });
});

describe("import job state machine", () => {
  it("allows the happy path and recovery steps only", () => {
    const path = ["draft", "uploaded", "analyzing", "mapping", "validating", "ready", "processing", "completed"] as const;
    for (let i = 0; i < path.length - 1; i++) expect(canTransition(path[i], path[i + 1])).toBe(true);
    expect(canTransition("validating", "mapping")).toBe(true);
    expect(canTransition("failed", "ready")).toBe(true);
    expect(canTransition("draft", "processing")).toBe(false);
    expect(canTransition("completed", "failed")).toBe(false);
    expect(canTransition("cancelled", "ready")).toBe(false);
  });

  it("lets every unfinished job fail or be cancelled, and nothing leave completed/cancelled", () => {
    for (const s of IMPORT_STATUSES) {
      expect(canTransition(s, "failed")).toBe(!isFinal(s));
      expect(canTransition(s, "cancelled")).toBe(!isFinal(s));
    }
    for (const to of IMPORT_STATUSES) {
      expect(canTransition("completed", to)).toBe(false);
      expect(canTransition("cancelled", to)).toBe(false);
    }
  });
});

describe("import jobs", () => {
  async function source(over: Partial<SourceInput> = {}) {
    const r = await createSource(db, input(over), admin);
    if (!r.ok) throw new Error();
    return r.source;
  }

  it("creates a draft job with history and audit", async () => {
    const s = await source();
    const r = await createJob(db, s.id, admin);
    expect(r.ok && r.job).toMatchObject({ status: "draft", version: 0, product: "local", sourceName: s.name });
    if (!r.ok) return;
    expect(await getJobEvents(db, r.job.id)).toMatchObject([{ fromStatus: null, toStatus: "draft", actor: admin.email }]);
  });

  it("won't create jobs for missing or archived sources", async () => {
    expect(await createJob(db, "nope", admin)).toEqual({ ok: false, reason: "source_not_found" });
    const s = await source({ status: "archived" });
    expect(await createJob(db, s.id, admin)).toEqual({ ok: false, reason: "source_archived" });
  });

  it("moves through states, recording timestamps, history and audit", async () => {
    const s = await source();
    const created = await createJob(db, s.id, admin);
    if (!created.ok) throw new Error();
    const id = created.job.id;
    for (const to of ["uploaded", "analyzing", "mapping", "validating", "ready", "processing"] as const) {
      expect((await transitionJob(db, { jobId: id, to, actor: "system" })).ok).toBe(true);
    }
    const done = await transitionJob(db, { jobId: id, to: "completed", actor: "system" });
    expect(done.ok && done.job).toMatchObject({ status: "completed", version: 7 });
    expect(done.ok && done.job.startedAt).toBeTruthy();
    expect(done.ok && done.job.finishedAt).toBeTruthy();
    expect((await getJobEvents(db, id)).map((e) => e.toStatus)).toEqual([
      "draft", "uploaded", "analyzing", "mapping", "validating", "ready", "processing", "completed",
    ]);
    expect(await transitionJob(db, { jobId: id, to: "failed", actor: "system" })).toMatchObject({ ok: false, reason: "invalid_transition" });
  });

  it("lets exactly one of two simultaneous claims win (duplicate deliveries are harmless)", async () => {
    const s = await source();
    const c = await createJob(db, s.id, admin);
    if (!c.ok) throw new Error();
    const id = c.job.id;
    for (const to of ["uploaded", "analyzing", "mapping", "validating", "ready"] as const) await transitionJob(db, { jobId: id, to, actor: "system" });

    const results = await Promise.all([
      transitionJob(db, { jobId: id, to: "processing", actor: "system" }),
      transitionJob(db, { jobId: id, to: "processing", actor: "system" }),
    ]);
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect(results.filter((r) => !r.ok).map((r) => !r.ok && r.reason)).toEqual(["conflict"]);
    const events = await getJobEvents(db, id);
    expect(events.filter((e) => e.toStatus === "processing")).toHaveLength(1);
  });

  it("rejects a stale expected version and records retry reasons", async () => {
    const s = await source();
    const c = await createJob(db, s.id, admin);
    if (!c.ok) throw new Error();
    const id = c.job.id;
    expect(await transitionJob(db, { jobId: id, to: "uploaded", actor: admin, expectedVersion: 5 })).toMatchObject({ ok: false, reason: "conflict" });
    const failed = await transitionJob(db, { jobId: id, to: "failed", actor: "system", reason: "File could not be read" });
    expect(failed.ok && failed.job).toMatchObject({ status: "failed", statusReason: "File could not be read" });
    const ev = await getJobEvents(db, id);
    expect(ev[ev.length - 1].detail).toEqual({ reason: "File could not be read" });
    expect(await transitionJob(db, { jobId: "missing", to: "failed", actor: "system" })).toEqual({ ok: false, reason: "not_found" });
  });

  it("pages newest first with a stable cursor", async () => {
    const s = await source();
    for (let i = 0; i < 5; i++) await createJob(db, s.id, admin);
    const first = await listJobs(db, { limit: 2 });
    expect(first.jobs).toHaveLength(2);
    const second = await listJobs(db, { limit: 2, before: first.nextBefore! });
    const third = await listJobs(db, { limit: 2, before: second.nextBefore! });
    const ids = [...first.jobs, ...second.jobs, ...third.jobs].map((j) => j.id);
    expect(new Set(ids).size).toBe(5);
    expect(third.nextBefore).toBeNull();
  });

  it("filters by status, source and product, and pages within the filter (W3.4)", async () => {
    const a = await source({ name: "Filter source A" });
    const b = await source({ name: "Filter source B" });
    const ids: string[] = [];
    for (let i = 0; i < 3; i++) {
      const c = await createJob(db, a.id, admin);
      if (c.ok) ids.push(c.job.id);
    }
    const other = await createJob(db, b.id, admin);
    await transitionJob(db, { jobId: ids[0], to: "failed", actor: "system", reason: "Test" });
    expect((await listJobs(db, { status: "failed" })).jobs.map((j) => j.id)).toEqual([ids[0]]);
    expect((await listJobs(db, { sourceId: b.id })).jobs.map((j) => j.id)).toEqual([other.ok ? other.job.id : ""]);
    const p1 = await listJobs(db, { sourceId: a.id, limit: 2 });
    const p2 = await listJobs(db, { sourceId: a.id, limit: 2, before: p1.nextBefore! });
    expect([...p1.jobs, ...p2.jobs].map((j) => j.id).sort()).toEqual([...ids].sort());
    expect((await listJobs(db, { product: a.product })).jobs.length).toBeGreaterThanOrEqual(3);
    expect((await listJobs(db, { product: "creator", sourceId: a.id })).jobs).toEqual([]);
  });
});

describe("audit log", () => {
  it("pages newest first", async () => {
    for (let i = 0; i < 5; i++) await writeAudit(db, { actor: "anonymous", action: "admin.login.failed", ip: "198.51.100.1" });
    const p1 = await listAudit(db, { limit: 3 });
    expect(p1.rows.map((r) => r.id)).toEqual([5, 4, 3]);
    const p2 = await listAudit(db, { limit: 3, before: p1.nextBefore! });
    expect(p2.rows.map((r) => r.id)).toEqual([2, 1]);
    expect(p2.nextBefore).toBeNull();
  });

  it("filters by admin, action or action group, target and date (W3.7)", async () => {
    const w = (actor: string, action: Parameters<typeof writeAudit>[1]["action"], targetId: string | undefined, at: string) =>
      db.prepare("INSERT INTO admin_audit_log (at, actor, action, target_type, target_id) VALUES (?, ?, ?, ?, ?)").bind(at, actor, action, targetId ? "workspace" : null, targetId ?? null).run();
    await w("a@example.com", "credits.granted", "ws1", "2026-12-01T10:00:00.000Z");
    await w("b@example.com", "billing.review_decided", "ws1", "2026-12-05T10:00:00.000Z");
    await w("b@example.com", "billing.refund_requested", "ws2", "2026-12-10T10:00:00.000Z");
    const ids = async (f: Parameters<typeof listAudit>[1]) => (await listAudit(db, f)).rows.map((r) => r.action);
    expect(await ids({ actor: "b@example.com" })).toEqual(["billing.refund_requested", "billing.review_decided"]);
    expect(await ids({ action: "credits.granted" })).toEqual(["credits.granted"]);
    expect(await ids({ action: "billing." })).toEqual(["billing.refund_requested", "billing.review_decided"]);
    expect(await ids({ targetId: "ws1" })).toEqual(["billing.review_decided", "credits.granted"]);
    expect(await ids({ from: "2026-12-02T00:00:00.000Z", to: "2026-12-10T00:00:00.000Z" })).toEqual(["billing.review_decided"]);
    expect(await ids({ actor: "b@example.com", targetId: "ws2" })).toEqual(["billing.refund_requested"]);
    expect(await auditActors(db)).toEqual(["b@example.com", "a@example.com"]);
  });

  it("is append-only in the database (W3.7, C-67 decision 3)", async () => {
    await writeAudit(db, { actor: "a@example.com", action: "credits.granted", targetType: "workspace", targetId: "ws1" });
    await expect(db.prepare("UPDATE admin_audit_log SET actor = 'x'").run()).rejects.toThrow(/admin_audit_log_append_only/);
    await expect(db.prepare("DELETE FROM admin_audit_log").run()).rejects.toThrow(/admin_audit_log_append_only/);
    await writeAudit(db, { actor: "a@example.com", action: "credits.deducted" });
    expect((await listAudit(db)).rows).toHaveLength(2);
  });
});
