import { beforeEach, describe, expect, it } from "vitest";
import { createTestDb } from "@/lib/db/sqlite-d1.testutil";
import type { Db } from "@/lib/db/types";
import { contentProblems, MissingVariables, render, sampleVars, usedVariables } from "./render";
import { mask, sendSystem, type SystemDeps } from "./send";
import { cleanContent, loadTemplate, publish, restore, revisions, saveDraft, setEnabled } from "./store";
import { CATEGORIES, TEMPLATES, templateFor } from "./templates";

const CTX = { siteUrl: "https://uaegtm.com", appUrl: "https://app.uaegtm.com", contactEmail: "hello@uaegtm.com" };
const BANNED = /we are thrilled|we're excited|your journey|unlock your|rest assured|committed to excellence|we value your business/i;

describe("system email registry (C-140)", () => {
  it("has unique ids, known categories and only declared variables in the defaults", () => {
    expect(new Set(TEMPLATES.map((t) => t.id)).size).toBe(TEMPLATES.length);
    for (const t of TEMPLATES) {
      expect(CATEGORIES.map((c) => c.id)).toContain(t.category);
      expect(contentProblems(t, t.defaults), t.id).toEqual([]);
      for (const [, row] of t.details ?? []) for (const k of usedVariables(row)) expect(t.variables.map((x) => x.key), `${t.id} ${k}`).toContain(k);
      for (const x of t.variables.filter((y) => y.url)) expect(x.sample).toMatch(/^https:\/\//);
      expect(Object.values(t.defaults).join(" "), t.id).not.toMatch(BANNED);
    }
  });

  it("marks sign-in, invitations, account status, payments and privacy as required", () => {
    for (const id of ["auth.magic_link", "workspace.invitation", "workspace.restricted", "workspace.suspended", "billing.dispute_opened", "billing.refund_completed", "privacy.acknowledgement"]) expect(templateFor(id)!.mandatory, id).toBe(true);
    for (const t of TEMPLATES.filter((x) => !x.mandatory)) expect(t.preference, t.id).toBeTruthy();
  });

  it("renders every template with sample values: a subject, a preheader, branded HTML and a full text twin", () => {
    for (const t of TEMPLATES) {
      const m = render(t, t.defaults, sampleVars(t), CTX);
      expect(m.subject).not.toMatch(/\{\{|\*\*/);
      expect(m.html).not.toMatch(/\{\{|\*\*/);
      expect(m.text).not.toMatch(/\{\{|\*\*|<[a-z]/i);
      expect(m.html).toContain("email-logo@2x.png");
      expect(m.html).toContain('alt="UAEGTM"');
      expect(m.html).toContain("#244B3B");
      expect(m.html).toContain('role="presentation"');
      if (t.defaults.ctaLabel) expect(m.text).toContain(t.defaults.ctaLabel);
    }
  });
});

describe("rendering (C-140)", () => {
  const t = templateFor("credits.purchased")!;
  it("escapes event values and admin text, so nothing becomes HTML", () => {
    const m = render(t, { ...t.defaults, body: "Hello <b>there</b> **{{workspace_name}}**" }, { ...sampleVars(t), workspace_name: "<script>x</script>" }, CTX);
    expect(m.html).not.toContain("<script>x");
    expect(m.html).toContain("&lt;script&gt;x&lt;/script&gt;");
    expect(m.html).toContain("Hello &lt;b&gt;there&lt;/b&gt;");
    expect(m.html).toMatch(/<strong[^>]*>&lt;script/);
  });

  it("never sends with a required value missing, and leaves out summary rows with no value", () => {
    expect(() => render(t, t.defaults, { ...sampleVars(t), credits_added: "" }, CTX)).toThrow(MissingVariables);
    const m = render(t, t.defaults, { ...sampleVars(t), expiry_date: "" }, CTX);
    expect(m.text).not.toContain("Valid until");
    expect(m.text).toContain("Order reference: ord_7Q2K9X");
  });

  it("links buttons only to the template's link variables or to UAEGTM paths", () => {
    const magic = templateFor("auth.magic_link")!;
    expect(contentProblems(magic, { ...magic.defaults, ctaTarget: "https://evil.example" })).not.toEqual([]);
    expect(contentProblems(t, { ...t.defaults, ctaTarget: "{{login_url}}" })).not.toEqual([]);
    expect(contentProblems(t, { ...t.defaults, body: "{{password}}" })).not.toEqual([]);
    expect(render(t, t.defaults, sampleVars(t), CTX).html).toContain("https://app.uaegtm.com/app/credits");
    const ack = templateFor("contact.acknowledgement")!;
    expect(render(ack, ack.defaults, sampleVars(ack), CTX).html).toContain("https://uaegtm.com/help");
    expect(cleanContent(t, { ...t.defaults, body: "<img src=x>" })).toMatchObject({ ok: false });
  });

  it("masks recipients for the log", () => {
    expect(mask("Sara.Mansour@Example.com")).toBe("s***@example.com");
  });
});

describe("sending, content storage and the log (C-140)", () => {
  let db: Db;
  let sent: { to: string; subject: string }[];
  let failures: string[];
  const deps = (env: SystemDeps["env"] = { APP_ENV: "production" }): SystemDeps => ({
    core: db,
    env,
    sleep: async () => undefined,
    send: async (_e, m) => {
      const f = failures.shift();
      if (f) return { ok: false, error: f };
      sent.push({ to: String(m.to), subject: m.subject });
      return { ok: true, id: `re_${sent.length}` };
    },
  });
  beforeEach(async () => {
    db = createTestDb("core");
    sent = [];
    failures = [];
  });
  const vars = sampleVars(templateFor("credits.low_balance")!);
  const logRows = () => db.prepare("SELECT template_id, recipient, status, attempts, provider_id, dedupe_key, reason FROM email_log ORDER BY created_at").all<Record<string, unknown>>().then((r) => r.results);

  it("sends once per event key, logs the provider id and a masked address", async () => {
    expect(await sendSystem(deps(), "credits.low_balance", "owner@acme.ae", vars, { dedupeKey: "low:ws1" })).toBe("sent");
    expect(await sendSystem(deps(), "credits.low_balance", "owner@acme.ae", vars, { dedupeKey: "low:ws1" })).toBe("duplicate");
    expect(sent).toHaveLength(1);
    expect(await logRows()).toEqual([expect.objectContaining({ recipient: "o***@acme.ae", status: "sent", provider_id: "re_1", attempts: 1 })]);
    expect(JSON.stringify(await logRows())).not.toContain("owner@acme.ae");
  });

  it("retries a busy provider, and a failed send gives its event key back", async () => {
    failures = ["HTTP 503"];
    expect(await sendSystem(deps(), "credits.low_balance", "owner@acme.ae", vars, { dedupeKey: "k1" })).toBe("sent");
    failures = ["HTTP 422 invalid", "HTTP 422 invalid"];
    expect(await sendSystem(deps(), "credits.low_balance", "owner@acme.ae", vars, { dedupeKey: "k2" })).toBe("failed");
    expect((await logRows()).find((r) => r.status === "failed")).toMatchObject({ attempts: 1, dedupe_key: null });
    failures = [];
    expect(await sendSystem(deps(), "credits.low_balance", "owner@acme.ae", vars, { dedupeKey: "k2" })).toBe("sent");
  });

  it("doesn't send with missing values, to non-test addresses outside production, or when an optional email is off", async () => {
    expect(await sendSystem(deps(), "credits.low_balance", "a@acme.ae", { ...vars, available: "" })).toBe("failed");
    expect(await sendSystem(deps({ APP_ENV: "staging", ADMIN_EMAILS: "admin@uaegtm.com" }), "credits.low_balance", "customer@acme.ae", vars)).toBe("skipped");
    expect(await sendSystem(deps({ APP_ENV: "staging", ADMIN_EMAILS: "admin@uaegtm.com" }), "credits.low_balance", "admin@uaegtm.com", vars)).toBe("sent");
    expect(await setEnabled(db, "admin@uaegtm.com", "credits.low_balance", false)).toEqual({ ok: true });
    expect(await sendSystem(deps(), "credits.low_balance", "a@acme.ae", vars)).toBe("disabled");
    expect(await setEnabled(db, "admin@uaegtm.com", "auth.magic_link", false)).toMatchObject({ ok: false, status: 409 });
    expect(sent.map((s) => s.to)).toEqual(["admin@uaegtm.com"]);
  });

  it("publishes versions, keeps drafts apart, restores old versions and audits every change", async () => {
    const t = templateFor("credits.low_balance")!;
    await saveDraft(db, "admin@uaegtm.com", t.id, { ...t.defaults, heading: "Draft heading" });
    expect((await loadTemplate(db, t.id))!.content.heading).toBe(t.defaults.heading);
    expect((await publish(db, "admin@uaegtm.com", t.id, { ...t.defaults, heading: "Balance is low" })).ok).toBe(true);
    expect((await publish(db, "admin@uaegtm.com", t.id, { ...t.defaults, heading: "Top up soon" })).ok).toBe(true);
    expect((await loadTemplate(db, t.id))!.content.heading).toBe("Top up soon");
    await restore(db, "admin@uaegtm.com", t.id, 1);
    const e = (await loadTemplate(db, t.id))!;
    expect([e.content.heading, e.version, e.draft]).toEqual(["Balance is low", 3, null]);
    expect((await revisions(db, t.id)).map((r) => r.version)).toEqual([3, 2, 1]);
    await expect(db.prepare("UPDATE email_template_revisions SET note = 'x'").run()).rejects.toThrow(/append_only/);
    const audit = await db.prepare("SELECT action FROM admin_audit_log WHERE target_id = ?").bind(t.id).all<{ action: string }>();
    expect(audit.results.map((a) => a.action)).toEqual(["email.draft_saved", "email.published", "email.published", "email.published"]);
    expect(await publish(db, "admin@uaegtm.com", t.id, { ...t.defaults, body: "{{secret}}" })).toMatchObject({ ok: false, status: 400 });
  });

  it("sends what was published", async () => {
    const t = templateFor("credits.low_balance")!;
    await publish(db, "admin@uaegtm.com", t.id, { ...t.defaults, subject: "{{workspace_name}} is nearly out of credits" });
    await sendSystem(deps(), t.id, "o@acme.ae", vars);
    expect(sent[0].subject).toBe("Falcon Growth Partners is nearly out of credits");
  });
});
