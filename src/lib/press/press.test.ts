import { readFileSync } from "node:fs";
import path from "node:path";
import { unzipSync, strFromU8 } from "fflate";
import { describe, expect, it } from "vitest";
import { createTestDb } from "@/lib/db/sqlite-d1.testutil";
import { guidelinesText, PALETTE } from "./brand";
import { inspectUpload, svgProblem } from "./files";
import { buildPackage, zipPath } from "./package";
import * as press from "./service";

const A = "admin@example.com";
const png = (w: number, h: number) => {
  const b = new Uint8Array(40);
  b.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52]);
  new DataView(b.buffer).setUint32(16, w);
  new DataView(b.buffer).setUint32(20, h);
  return b;
};
const mp4 = () => { const b = new Uint8Array(32); b.set(new TextEncoder().encode("\0\0\0\x18ftypisom"), 0); return b; };

/** An in-memory R2 bucket with just what the press code uses. */
function bucket() {
  const store = new Map<string, Uint8Array>();
  const b = {
    store,
    put: async (k: string, v: Uint8Array | ArrayBuffer) => { store.set(k, new Uint8Array(v as ArrayBuffer)); },
    get: async (k: string) => { const v = store.get(k); return v ? { arrayBuffer: async () => v.slice().buffer, body: v } : null; },
    head: async (k: string) => (store.has(k) ? { size: store.get(k)!.length } : null),
    delete: async (k: string) => { store.delete(k); },
    createMultipartUpload: async () => { throw new Error("not expected for small packages"); },
  };
  return b as unknown as R2Bucket & { store: Map<string, Uint8Array> };
}
const put = (b: R2Bucket) => async (k: string, v: Uint8Array) => void (await b.put(k, v));
const readStatic = async (p: string) => {
  try { return new Uint8Array(readFileSync(path.join(process.cwd(), "public", p))); } catch { return null; }
};

describe("press uploads", () => {
  it("decides the type from the bytes and refuses unsafe SVG", () => {
    expect(inspectUpload("screenshot", png(2880, 1800))).toMatchObject({ ok: true, file: { format: "PNG", width: 2880, height: 1800 } });
    expect(inspectUpload("screenshot", new TextEncoder().encode("<svg viewBox='0 0 1 1'/>")).ok).toBe(false); // SVG only for brand marks
    expect(inspectUpload("logo", new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 40"><path d="M0 0h1"/></svg>'))).toMatchObject({ ok: true, file: { format: "SVG", width: 120, height: 40 } });
    expect(svgProblem('<svg><script>alert(1)</script></svg>')).toMatch(/scripts/);
    expect(svgProblem('<svg onload="x()"></svg>')).toMatch(/event handlers/);
    expect(svgProblem('<svg><image href="https://evil.example/x.png"/></svg>')).toMatch(/inside themselves/);
    expect(svgProblem('<svg><use href="#a"/></svg>')).toBeNull();
    expect(inspectUpload("video", mp4())).toMatchObject({ ok: true, file: { format: "MP4" } });
    expect(inspectUpload("video", png(10, 10)).ok).toBe(false);
    expect(inspectUpload("guideline", new TextEncoder().encode("%PDF-1.7 …"))).toMatchObject({ ok: true, file: { format: "PDF" } });
    expect(inspectUpload("screenshot", new Uint8Array(11 * 1024 * 1024)).ok).toBe(false);
  });
  it("parses durations", () => {
    expect(press.parseDuration("2:45")).toBe(165);
    expect(press.parseDuration("1:02:03")).toBe(3723);
    expect(press.parseDuration("90")).toBe(90);
    expect(press.parseDuration("2:75")).toBeNull();
    expect(press.durationText(165)).toBe("2:45");
  });
});

describe("press seed", () => {
  it("ships the official logo set and real screenshots, all published, with files that exist and match", async () => {
    const db = createTestDb("core");
    const all = await press.items(db);
    expect(all.filter((i) => i.kind === "screenshot")).toHaveLength(10);
    expect(all.every((i) => i.status === "published" && i.source === "official")).toBe(true);
    for (const i of all) {
      const bytes = await readStatic(i.staticPath!);
      expect(bytes?.length, i.staticPath!).toBe(i.bytes);
      expect(i.alt.length).toBeGreaterThan(5);
    }
    const t = await press.texts(db);
    for (const k of press.TEXT_KEYS) expect(t[k]?.published?.length).toBeGreaterThan(40);
    expect(t.one_line!.published!.length).toBeLessThanOrEqual(press.TEXT_LIMIT.one_line);
    // Never invented company facts.
    const facts = (await press.facts(db)).map((f) => `${f.label} ${f.value}`).join(" ").toLowerCase();
    for (const banned of ["founded", "headquarter", "employees", "customers", "records", "revenue", "award"]) expect(facts).not.toContain(banned);
    expect((await press.cases(db))).toHaveLength(0);
    // Product areas only point at published screenshots and live site pages.
    const kit = await press.publicKit(db);
    expect(kit.products.filter((p) => p.screenshotId).every((p) => p.screenshot?.status === "published")).toBe(true);
    expect(PALETTE.map((p) => p.hex)).toEqual(["#244B3B", "#DCE5D5", "#30342D", "#F5EFE3", "#FFFFFF"]);
    expect(guidelinesText()).toContain("Olive Forest  #244B3B");
  });
});

describe("press workflow", () => {
  it("moves items only along the workflow, checks versions and returns edited items to draft", async () => {
    const db = createTestDb("core");
    const files = bucket();
    const r = await press.addUpload(db, put(files), A, "screenshot", png(1600, 1000), "My Shot.png", { title: "Lists", category: "Workspace & Teams" });
    if (!r.ok) throw new Error(r.error);
    let i = (await press.item(db, r.id))!;
    expect(i).toMatchObject({ status: "draft", format: "PNG", width: 1600, filename: "My-Shot.png" });
    expect(await press.moveItem(db, A, i.id, i.version, "published")).toMatchObject({ ok: false });
    expect(await press.moveItem(db, A, i.id, i.version, "pending")).toMatchObject({ ok: false, error: "Add alt text before publishing." });
    const u = await press.updateItem(db, A, i.id, i.version, { title: "Lists", category: "Workspace & Teams", alt: "Saved lists page" });
    if (!u.ok) throw new Error(u.error);
    expect(await press.updateItem(db, A, i.id, i.version, { title: "Stale" })).toMatchObject({ ok: false, status: 409 });
    for (const to of ["pending", "approved", "published"] as const) {
      i = (await press.item(db, i.id))!;
      expect(await press.moveItem(db, A, i.id, i.version, to)).toMatchObject({ ok: true });
    }
    expect((await press.publicFile(db, i.id))?.id).toBe(i.id);
    // Editing a published item takes it off the public page until it's published again.
    i = (await press.item(db, i.id))!;
    await press.updateItem(db, A, i.id, i.version, { title: "Lists, edited", category: "Workspace & Teams", alt: "Saved lists page" });
    expect((await press.item(db, i.id))!.status).toBe("draft");
    expect(await press.publicFile(db, i.id)).toBeNull();
    // Delete needs the exact name and never touches official files.
    expect(await press.deleteItem(db, files.delete.bind(files), A, i.id, "nope")).toMatchObject({ ok: false });
    expect(await press.deleteItem(db, files.delete.bind(files), A, i.id, "Lists, edited")).toMatchObject({ ok: true });
    expect(files.store.size).toBe(0);
    expect(await press.deleteItem(db, files.delete.bind(files), A, "press-lockup-svg", "Primary logo")).toMatchObject({ ok: false });
    const audit = await db.prepare("SELECT action FROM admin_audit_log WHERE action LIKE 'press.%'").all<{ action: string }>();
    expect(audit.results.map((a) => a.action)).toEqual(expect.arrayContaining(["press.item_added", "press.item_changed", "press.item_status", "press.item_deleted"]));
  });

  it("keeps the published description live while a new draft is reviewed", async () => {
    const db = createTestDb("core");
    const before = (await press.texts(db)).short!;
    const s = await press.saveText(db, A, "short", before.version, "A new short description that is still under review by the team.");
    if (!s.ok) throw new Error(s.error);
    expect((await press.publicKit(db)).texts.short).toBe(before.published);
    expect(await press.moveText(db, A, "short", s.version, "publish")).toMatchObject({ ok: false });
    await press.moveText(db, A, "short", s.version, "pending");
    await press.moveText(db, A, "short", s.version + 1, "approved");
    expect(await press.moveText(db, A, "short", s.version + 2, "publish")).toMatchObject({ ok: true });
    expect((await press.publicKit(db)).texts.short).toMatch(/^A new short description/);
    expect(await press.saveText(db, A, "one_line", (await press.texts(db)).one_line!.version, "two\nlines")).toMatchObject({ ok: false });
  });

  it("never publishes a result without its source, and only shows published ones", async () => {
    const db = createTestDb("core");
    const c = await press.saveRow(db, A, "press_cases", null, 0, { title: "Agency pilot", metric: "40 meetings" });
    if (!c.ok) throw new Error(c.error);
    expect(await press.moveRow(db, A, "press_cases", c.id, 1, "pending")).toMatchObject({ ok: false });
    const e = await press.saveRow(db, A, "press_cases", c.id, 1, { title: "Agency pilot", metric: "40 meetings", period: "Q1 2027", description: "Booked meetings from one list.", source: "Customer's CRM report", attribution: "customer" });
    if (!e.ok) throw new Error(e.error);
    expect((await press.publicKit(db)).cases).toHaveLength(0);
    for (const [v, to] of [[2, "pending"], [3, "approved"], [4, "published"]] as const) expect(await press.moveRow(db, A, "press_cases", c.id, v, to)).toMatchObject({ ok: true });
    expect((await press.publicKit(db)).cases[0]).toMatchObject({ title: "Agency pilot", attribution: "customer" });
    expect(press.cleanFact({ label: "LinkedIn", value: "UAEGTM", kind: "social", href: "/x" })).toMatch(/https/);
    expect(await press.cleanProduct(db, { name: "X", summary: "Y", href: "https://evil.example" })).toMatch(/this site/);
  });
});

describe("press package", () => {
  it("builds a ZIP from published files and texts only, and publishing keeps one live package", async () => {
    const db = createTestDb("core");
    const files = bucket();
    // A draft upload must never reach the package.
    const d = await press.addUpload(db, put(files), A, "screenshot", png(800, 500), "draft.png", { title: "Unreviewed draft" });
    expect(d.ok).toBe(true);
    const sent: string[] = [];
    const s = await press.startPackage(db, async (id) => void sent.push(id), A);
    if (!s.ok) throw new Error(s.error);
    expect(await press.startPackage(db, async () => {}, A)).toMatchObject({ ok: false, status: 409 });
    const r = await buildPackage({ db, files, readStatic, siteUrl: "https://uaegtm.com", liveFacts: [{ label: "Press contact", value: "hello@uaegtm.com" }] }, sent[0]);
    expect(r).toEqual({ status: "ready" });
    const pkg = (await press.packages(db))[0];
    expect(pkg).toMatchObject({ status: "ready", version: 1 });
    const zip = unzipSync(files.store.get(pkg.r2Key!)!);
    const names = Object.keys(zip);
    expect(names.every((n) => n.startsWith("UAEGTM-Press-Kit/"))).toBe(true);
    expect(names).toContain("UAEGTM-Press-Kit/Logos/UAEGTM-primary-logo.svg");
    expect(names).toContain("UAEGTM-Press-Kit/Screenshots/UAEGTM-people-search-2880px.png");
    expect(names).toContain("UAEGTM-Press-Kit/Company-Descriptions/full-description.txt");
    expect(names.some((n) => n.includes("unreviewed"))).toBe(false);
    expect(strFromU8(zip["UAEGTM-Press-Kit/README.txt"])).toMatch(/Version 1, generated/);
    expect(strFromU8(zip["UAEGTM-Press-Kit/Company-Facts/company-facts.txt"])).toContain("Press contact: hello@uaegtm.com");
    expect(pkg.files).toBe(names.length);
    expect(pkg.bytes).toBe(files.store.get(pkg.r2Key!)!.length);
    // Nothing is public until published; a second package supersedes the first only when it's published.
    expect(await press.currentPackage(db)).toBeNull();
    expect(await press.publishPackage(db, A, pkg.id)).toEqual({ ok: true });
    const s2 = await press.startPackage(db, async (id) => void sent.push(id), A);
    if (!s2.ok) throw new Error(s2.error);
    expect((await press.currentPackage(db))?.version).toBe(1);
    await buildPackage({ db, files, readStatic, siteUrl: "https://uaegtm.com", liveFacts: [] }, s2.id);
    await press.publishPackage(db, A, s2.id);
    expect((await press.currentPackage(db))?.version).toBe(2);
    expect((await press.packages(db)).find((p) => p.version === 1)?.status).toBe("superseded");
    expect(zipPath({ kind: "video", title: "Platform tour", format: "MP4", width: null } as never)).toBe("Videos/UAEGTM-platform-tour.mp4");
  });

  it("fails clearly when a file can't be read", async () => {
    const db = createTestDb("core");
    const s = await press.startPackage(db, async () => {}, A);
    if (!s.ok) throw new Error(s.error);
    const r = await buildPackage({ db, files: bucket(), readStatic: async () => null, siteUrl: "https://uaegtm.com", liveFacts: [] }, s.id);
    expect(r.status).toBe("failed");
    expect((await press.packages(db))[0]).toMatchObject({ status: "failed" });
    expect((await press.packages(db))[0].error).toMatch(/couldn't be read/);
  });
});
