import { beforeEach, describe, expect, it } from "vitest";
import { createTestDb } from "../db/sqlite-d1.testutil";
import type { Db } from "../db/types";
import { createSource } from "../data-sources/repo";
import { createAnalyzer } from "./analyze";
import { parseCsv } from "./csv-stream";
import { initialFileMapping } from "./mapping";
import * as N from "./normalize";
import { getCheckpoint, processChunk, readRows, type PipelineBucket, type Plan } from "./pipeline";
import { createJob, getJob, transitionJob } from "./repo";
import { backToMapping, failRun, finishRun, loadPlan, startImport, startValidation, type ImportReport, type Profile, type WorkflowStarter } from "./runs";
import { transformRow } from "./transform";
import { testPrivacyKeys } from "../privacy/keys";
import { memoryJournal } from "../privacy/journal";
import { applySuppression, type PrivacyCtx } from "../privacy/suppression";

const admin = { email: "support@munchreach.com", ip: "203.0.113.7" };
const enc = new TextEncoder();
let privacy: PrivacyCtx;

function memoryBucket() {
  const objects = new Map<string, Uint8Array>();
  const bucket: PipelineBucket & { objects: typeof objects; text(key: string): string } = {
    objects,
    text: (key) => new TextDecoder().decode(objects.get(key)),
    async get(key, opts) {
      const o = objects.get(key);
      if (!o) return null;
      const slice = opts?.range ? o.subarray(opts.range.offset, opts.range.offset + opts.range.length) : o;
      return { arrayBuffer: async () => slice.slice().buffer };
    },
    async put(key, value) {
      objects.set(key, typeof value === "string" ? enc.encode(value) : value);
    },
    async list({ prefix }) {
      return { objects: [...objects.keys()].filter((k) => k.startsWith(prefix)).map((key) => ({ key })), truncated: false };
    },
    async delete(keys) {
      for (const k of Array.isArray(keys) ? keys : [keys]) objects.delete(k);
    },
  };
  return bucket;
}

describe("normalisation", () => {
  it("phones: UAE numbers to E.164, Excel damage refused", () => {
    expect(N.phone("+971 50 123 4567")).toEqual({ ok: true, value: "+971501234567" });
    expect(N.phone("050-123-4567")).toEqual({ ok: true, value: "+971501234567" });
    expect(N.phone("'971501234567")).toEqual({ ok: true, value: "+971501234567" });
    expect(N.phone("04 123 4567")).toEqual({ ok: true, value: "+97141234567" });
    expect(N.phone("tel:+97143334444")).toEqual({ ok: true, value: "+97143334444" });
    expect(N.phone("+44 20 7946 0958")).toEqual({ ok: true, value: "+442079460958" });
    expect(N.phone("(212) 352-3200")).toEqual({ ok: true, value: "+12123523200" });
    expect(N.phone("3474422").ok).toBe(false); // no area code
    expect(N.phone("0800.709.7751 (2,2,1)").ok).toBe(false);
    expect(N.phone("9.71501E+11")).toEqual({ ok: false, problem: "scientific_notation" });
    expect(N.phone("12")).toEqual({ ok: false, problem: "invalid_phone" });
  });

  it("emails, websites and LinkedIn", () => {
    expect(N.email(" Info@Example.AE ")).toEqual({ ok: true, value: "info@example.ae" });
    expect(N.email("mailto:a@b.co")).toEqual({ ok: true, value: "a@b.co" });
    expect(N.email("not an email").ok).toBe(false);
    expect(N.website("WWW.Gymnation.com/")).toEqual({ ok: true, value: { url: "https://www.gymnation.com", domain: "gymnation.com" } });
    expect(N.website("http://x.ae/about?a=1")).toEqual({ ok: true, value: { url: "http://x.ae/about?a=1", domain: "x.ae" } });
    expect(N.website("not a site").ok).toBe(false);
    expect(N.linkedin("http://ae.linkedin.com/in/Aji-Abraham/")).toEqual({ ok: true, value: "https://www.linkedin.com/in/aji-abraham" });
  });

  it("placeholder, test and junk emails are left out; synthetic sources keep reserved test domains (C-158)", () => {
    for (const e of ["filler@godaddy.com", "email@domain.ae", "abc@xyz.com", "info@abc.com", "you@youremail.com", "a@yourcompany.com", "x@yopmail.com", "logo@2x.png", "id@sentry.io", "a@o12.ingest.sentry.io", "info@example.com", "info@gym.example", "a@b.test"])
      expect(N.contactEmail(e), e).toEqual({ ok: false, problem: "placeholder_email" });
    expect(N.contactEmail("%20info@gymnation.ae")).toEqual({ ok: true, value: "info@gymnation.ae" });
    expect(N.contactEmail("info@gymnation.com")).toEqual({ ok: true, value: "info@gymnation.com" });
    expect(N.contactEmail("owner@gmail.com").ok).toBe(true);
    expect(N.contactEmail("info@godaddy.com").ok).toBe(true); // only the template address, not the whole domain
    expect(N.contactEmail("info@gym.example", { allowReserved: true })).toEqual({ ok: true, value: "info@gym.example" });
    expect(N.contactEmail("info@example.com", { allowReserved: true }).ok).toBe(true);
    expect(N.contactEmail("filler@godaddy.com", { allowReserved: true }).ok).toBe(false);
    // Suppression and removal requests accept every well-formed address, placeholders included.
    expect(N.email("info@example.com")).toEqual({ ok: true, value: "info@example.com" });
    expect(N.email("filler@godaddy.com").ok).toBe(true);
  });

  it("emirates in English, Arabic and common variants", () => {
    for (const [v, code] of [["Dubai", "AE-DU"], ["دبي", "AE-DU"], ["Abu Dhabi Emirate", "AE-AZ"], ["أبو ظبي", "AE-AZ"], ["RAK", "AE-RK"], ["Ras Al-Khaimah", "AE-RK"], ["Umm Al Quwain", "AE-UQ"], ["Dubai - United Arab Emirates", "AE-DU"]])
      expect(N.emirate(v)).toEqual({ ok: true, value: code });
    expect(N.emirate("London")).toEqual({ ok: false, problem: "unknown_emirate" });
  });

  it("numbers, lists, dates, coordinates and company match keys", () => {
    expect(N.number("1,250.5")).toEqual({ ok: true, value: 1250.5 });
    expect(N.integer("4.5").ok).toBe(false);
    expect(N.list("gym; pool , gym|spa")).toEqual({ ok: true, value: ["gym", "pool", "spa"] });
    expect(N.date("09/12/2025")).toEqual({ ok: true, value: "2025-12-09" });
    expect(N.date("2025-02-30").ok).toBe(false);
    expect(N.coordinate("25.2", "lat")).toEqual({ ok: true, value: 25.2 });
    expect(N.coordinate("125", "lat").ok).toBe(false);
    expect(N.companyMatchKey("Best Power Controls L.L.C.")).toBe("best power controls");
    expect(N.companyMatchKey("Acme FZ-LLC")).toBe(N.companyMatchKey("ACME"));
  });
});

describe("garbled text and placeholders (real B2B file, 2026-12-29)", () => {
  it("repairs UTF-8 that was read as Windows-1252", () => {
    expect(N.cleanText("KÃ¸benhavn")).toBe("København");
    expect(N.cleanText("70 Avenue GÃ©nÃ©ral-Guisan")).toBe("70 Avenue Général-Guisan");
    expect(N.cleanText("International Olympic Committee â€“ IOC")).toBe("International Olympic Committee – IOC");
    expect(N.cleanText("Weâ€™re hiring")).toBe("We’re hiring");
    expect(N.cleanText("DÃ¼sseldorf")).toBe("Düsseldorf");
  });

  it("leaves text alone unless the repair is certain", () => {
    for (const v of ["Société Générale", "Ãcole", "مجموعة الإمارات", "Café Ã la carte", "plain ASCII", "Ã", "São Paulo"]) expect(N.cleanText(v)).toBe(v);
    // Mixed: real accents next to damage can't be undone byte-for-byte, so the value is kept.
    expect(N.cleanText("Zürich KÃ¸benhavn")).toBe("Zürich KÃ¸benhavn");
  });

  it("treats dashes and N/A in text fields as no value", () => {
    for (const v of ["-", "--", " – ", "N/A", "n/a", "?", "."]) expect(N.isPlaceholder(v)).toBe(true);
    for (const v of ["", "A", "3M", "-ve Energy", "N/A Holdings", "Na"]) expect(N.isPlaceholder(v)).toBe(false);
    const m = initialFileMapping("b2b", ["First Name", "Last Name", "Email", "Company", "Website"]);
    const t = transformRow("b2b", m, ["Aisha", "Khan", "aisha@example.com", "-", "example.com"], { synthetic: true });
    expect(t?.ok).toBe(true);
    if (!t?.ok) return;
    expect(t.fields["company.name"]).toBeUndefined();
    expect(t.fields["person.first_name"]).toBe("Aisha");
    expect(t.warnings).toEqual([]);
  });
});

describe("transformRow", () => {
  const headers = ["Name", "Phone", "Website", "State", "Logo URL", "Has Website"];
  const mapping = initialFileMapping("local", headers);
  mapping.columns[5] = { index: 5, header: "Has Website", action: "ignore" };

  it("cleans mapped values, keeps extras, drops ignored, derives the domain", () => {
    const t = transformRow("local", mapping, ["GymNation ", "04 123 4567", "www.gymnation.com", "Dubai", "https://logo", "Yes"]);
    expect(t?.ok).toBe(true);
    if (!t?.ok) return;
    expect(t.key).toBe("phone:+97141234567|gymnation");
    expect(t.fields).toMatchObject({ "business.name": "GymNation", "business.phone": "+97141234567", "business.domain": "gymnation.com", "business.emirate": "AE-DU" });
    expect(t.extra).toEqual({ "Logo URL": "https://logo" });
    expect(t.dims).toEqual({ emirate: "Dubai" });
  });

  it("drops bad optional values with a warning but keeps the row", () => {
    const t = transformRow("local", mapping, ["Gym", "9.71501E+11", "www.gym.ae", "Mars", "", ""]);
    expect(t?.ok && t.key).toBe("web:gym.ae|gym");
    expect(t?.warnings.map((w) => w.problem)).toEqual(["scientific_notation", "unknown_emirate"]);
  });

  it("rejects rows without identity and skips empty rows", () => {
    expect(transformRow("local", mapping, ["", "0501234567", "", "", "", ""])).toMatchObject({ ok: false, code: "missing_name" });
    expect(transformRow("local", mapping, ["Gym", "", "", "", "x", ""])).toMatchObject({ ok: false, code: "missing_identity" });
    expect(transformRow("local", mapping, ["", " ", "", "", "", ""])).toBeNull();
  });

  it("B2B identity: email, then LinkedIn, then name + company", () => {
    const h = ["First Name", "Last Name", "Company", "Email", "Person Linkedin Url"];
    const m = initialFileMapping("b2b", h);
    expect(transformRow("b2b", m, ["Aji", "Abraham", "BPC LLC", "AJI@bpcme.com", ""])).toMatchObject({ ok: true, key: "email:aji@bpcme.com" });
    expect(transformRow("b2b", m, ["Aji", "Abraham", "BPC LLC", "", "linkedin.com/in/aji"])).toMatchObject({ ok: true, key: "linkedin:https://www.linkedin.com/in/aji" });
    expect(transformRow("b2b", m, ["Aji", "Abraham", "BPC LLC", "bad email", ""])).toMatchObject({ ok: true, key: "name:aji abraham|bpc" });
    expect(transformRow("b2b", m, ["Aji", "", "", "", ""])).toMatchObject({ ok: false, code: "missing_identity" });
  });
});

describe("readRows", () => {
  it("cuts chunks on row boundaries, even inside quotes, with multi-byte text and a BOM", async () => {
    const bucket = memoryBucket();
    const lines = ["Name,Notes"];
    for (let i = 0; i < 60; i++) lines.push(i % 7 === 0 ? `مركز ${i},"line one\nline ""two"", ${i}"` : `Gym ${i},دبي مارينا ${i}`);
    const text = lines.join("\r\n") + "\r\n";
    const bytes = new Uint8Array([0xef, 0xbb, 0xbf, ...enc.encode(text)]);
    bucket.objects.set("f", bytes);
    const file = { r2Key: "f", size: bytes.length };
    const rows: string[][] = [];
    for (let off = 0, guard = 0; ; guard++) {
      const r = await readRows(bucket, file, off, ",", 64);
      rows.push(...r.rows);
      if (r.done) break;
      expect(r.nextOffset).toBeGreaterThan(off);
      off = r.nextOffset;
      expect(guard).toBeLessThan(500);
    }
    expect(rows).toEqual(parseCsv(text).rows);
  });
});

// ── Full runs on a real-shaped file ───────────────────────────────────────────

const CSV = [
  "Name,Phone,Website,State,Category,Email 1,Logo URL",
  "Gym A,+971 4 111 1111,gyma.ae,Dubai,Gym,a@gyma.ae,https://logo/a",
  "Gym B,050 222 2222,,Sharjah,Gym,,",
  "Gym A,+971 4 111 1111,gyma.ae,Dubai,Gym,a@gyma.ae,https://logo/a", // duplicate of row 1
  ",050 333 3333,,Dubai,Gym,,", // rejected: no name
  "",
  'Café "C",9.71501E+11,cafe-c.ae,دبي,Fitness center,blocked@cafe.ae,', // bad phone (warning); suppressed email
  "Gym D,04 444 4444,gymd.ae,Ajman,Fitness center,d@gymd.ae,",
].join("\n") + "\n";

let core: Db;
let intake: Db;
let bucket: ReturnType<typeof memoryBucket>;
let starts: Array<{ id: string; params: { jobId: string; run: string } }>;
const workflow: WorkflowStarter = { create: async (o) => void starts.push(o) };

async function setupJob(csv = CSV) {
  const s = await createSource(core, {
    name: "Gyms", product: "local", description: null, owner: "Team", collectionMethod: "Test", collectedOn: null,
    usagePermission: "pending", usageNotes: null, publishAllowed: false, refreshCadence: "one_off", status: "active",
  }, admin);
  if (!s.ok) throw new Error();
  const j = await createJob(core, s.source.id, admin);
  if (!j.ok) throw new Error();
  const jobId = j.job.id;
  const bytes = enc.encode(csv);
  const fileId = crypto.randomUUID();
  const key = `imports/${jobId}/${fileId}/original.csv`;
  bucket.objects.set(key, bytes);
  const rows = parseCsv(csv).rows;
  const a = createAnalyzer(rows[0]);
  rows.slice(1).forEach((r) => a.addRow(r));
  const analysis = a.finish({ delimiter: ",", hadBom: false, durationMs: 1 });
  const mapping = initialFileMapping("local", analysis.headers);
  await core.batch([
    core.prepare(
      "INSERT INTO import_files (id, job_id, kind, format, r2_key, original_name, size_bytes, status, analysis, created_at) VALUES (?, ?, 'original', 'csv', ?, 'gyms.csv', ?, 'uploaded', ?, ?)",
    ).bind(fileId, jobId, key, bytes.length, JSON.stringify(analysis), new Date().toISOString()),
    core.prepare("UPDATE import_jobs SET mapping = ? WHERE id = ?").bind(JSON.stringify({ catalogVersion: 1, files: { [fileId]: mapping } }), jobId),
  ]);
  for (const to of ["uploaded", "analyzing", "mapping"] as const) await transitionJob(core, { jobId, to, actor: admin });
  return { jobId, fileId, sourceId: s.source.id };
}

/** Runs every chunk of every file, like the Workflow does. */
async function runAll(plan: Plan, chunkBytes = 64) {
  for (const f of plan.files)
    for (let i = 0; i < 1000; i++) {
      const r = await processChunk(plan, f, { core, intake, bucket, privacy, chunkBytes });
      if (r.done) break;
    }
  await finishRun(core, intake, plan);
}

beforeEach(async () => {
  core = createTestDb("core");
  intake = createTestDb("local");
  bucket = memoryBucket();
  starts = [];
  privacy = { core, keys: await testPrivacyKeys(), journal: memoryJournal() };
  await applySuppression(privacy, { target: { kind: "email", value: "blocked@cafe.ae" }, effect: "suppress", basis: "opt_out", reason: "Synthetic test opt-out" }, "test");
});

describe("validation run", () => {
  it("profiles the file exactly and writes no records", async () => {
    const { jobId } = await setupJob();
    expect(await startValidation({ core, intake, bucket, workflow }, jobId, admin)).toEqual({ ok: true });
    expect(starts[0].params).toEqual({ jobId, run: "validate" });
    expect((await getJob(core, jobId))?.status).toBe("validating");

    await runAll(await loadPlan(core, jobId, "validate"));
    const job = (await getJob(core, jobId))!;
    expect(job.status).toBe("ready");
    const row = await core.prepare("SELECT profile FROM import_jobs WHERE id = ?").bind(jobId).first<{ profile: string }>();
    const p = JSON.parse(row!.profile) as Profile;
    expect(p.totals).toMatchObject({ rows: 7, emptyRows: 1, rejected: 1, duplicates: 1, suppressed: 1, valid: 3, created: 3, updated: 0, warnings: 1 });
    expect(p.totals.problems).toEqual({ "business.phone:scientific_notation": 1 });
    expect(p.dimensions.find((d) => d.dim === "category")?.top).toEqual([
      { value: "Gym", n: 2 },
      { value: "Fitness center", n: 1 },
    ]);
    expect(p.dimensions.find((d) => d.dim === "emirate")).toMatchObject({ distinct: 3 });
    expect((await intake.prepare("SELECT count(*) AS c FROM staged_records").first<{ c: number }>())?.c).toBe(0);

    const report = [...bucket.objects.keys()].filter((k) => k.startsWith(`reports/${jobId}/validate/`));
    expect(report.some((k) => k.endsWith("preview.json"))).toBe(true);
    const errors = report.filter((k) => k.endsWith(".csv")).map((k) => bucket.text(k)).join("");
    expect(errors).toContain("Rejected");
    expect(errors).toContain("scientific notation");
  });

  it("re-validating starts from scratch; going back to mapping works", async () => {
    const { jobId } = await setupJob();
    await startValidation({ core, intake, bucket, workflow }, jobId, admin);
    await runAll(await loadPlan(core, jobId, "validate"));
    await startValidation({ core, intake, bucket, workflow }, jobId, admin); // from "ready"
    await runAll(await loadPlan(core, jobId, "validate"));
    const p = JSON.parse((await core.prepare("SELECT profile FROM import_jobs WHERE id = ?").bind(jobId).first<{ profile: string }>())!.profile) as Profile;
    expect(p.totals).toMatchObject({ valid: 3, duplicates: 1 }); // not doubled
    expect(await backToMapping(core, jobId, admin)).toEqual({ ok: true });
  });

  it("returns to mapping with a reason when validation fails", async () => {
    const { jobId } = await setupJob();
    await startValidation({ core, intake, bucket, workflow }, jobId, admin);
    await failRun(core, { jobId, run: "validate" }, "The stored file is missing.");
    expect(await getJob(core, jobId)).toMatchObject({ status: "mapping", statusReason: "Validation failed: The stored file is missing." });
  });

  it("refuses to run when the stored file no longer matches its analysis", async () => {
    const { jobId, fileId } = await setupJob();
    const key = `imports/${jobId}/${fileId}/original.csv`;
    bucket.objects.set(key, enc.encode("Other,Header\n1,2\n" + "x".repeat(400)));
    await core.prepare("UPDATE import_files SET size_bytes = ? WHERE id = ?").bind(bucket.objects.get(key)!.length, fileId).run();
    await startValidation({ core, intake, bucket, workflow }, jobId, admin);
    const plan = await loadPlan(core, jobId, "validate");
    await expect(processChunk(plan, plan.files[0], { core, intake, bucket, privacy })).rejects.toThrow(/doesn't match/);
  });
});

describe("import run", () => {
  async function validated() {
    const ids = await setupJob();
    await startValidation({ core, intake, bucket, workflow }, ids.jobId, admin);
    await runAll(await loadPlan(core, ids.jobId, "validate"));
    return ids;
  }

  it("stages exactly the valid, non-duplicate, non-suppressed rows, unpublished", async () => {
    const { jobId } = await validated();
    expect(await startImport({ core, workflow }, jobId, admin)).toEqual({ ok: true });
    await runAll(await loadPlan(core, jobId, "import"));
    const job = (await getJob(core, jobId))!;
    expect(job).toMatchObject({ status: "completed", rowsProcessed: 6, rowsRejected: 1, rowsDuplicate: 1, rowsUpdated: 0, rowsSkipped: 1 });
    const { results } = await intake.prepare("SELECT record_key, status, fields, extra FROM staged_records ORDER BY row_number").all<{ record_key: string; status: string; fields: string; extra: string | null }>();
    expect(results.map((r) => r.record_key)).toEqual(["phone:+97141111111|gym a", "phone:+971502222222|gym b", "phone:+97144444444|gym d"]);
    expect(results.every((r) => r.status === "staged")).toBe(true);
    expect(JSON.parse(results[0].extra!)).toEqual({ "Logo URL": "https://logo/a" });
    const report = JSON.parse((await core.prepare("SELECT report FROM import_jobs WHERE id = ?").bind(jobId).first<{ report: string }>())!.report) as ImportReport;
    expect(report.totals).toMatchObject({ created: 3, rejected: 1, duplicates: 1, suppressed: 1 });
    expect(report.warnings.join(" ")).toMatch(/suppression list/);
    expect((await intake.prepare("SELECT count(*) AS c FROM job_keys").first<{ c: number }>())?.c).toBe(0);
  });

  it("re-importing the same source updates changed records and skips unchanged ones", async () => {
    const first = await validated();
    await startImport({ core, workflow }, first.jobId, admin);
    await runAll(await loadPlan(core, first.jobId, "import"));

    // A refresh of the same source: Gym B changed its website.
    const ids = await (async () => {
      const j = await createJob(core, first.sourceId, admin);
      if (!j.ok) throw new Error();
      return j.job.id;
    })();
    const csv2 = CSV.replace("Gym B,050 222 2222,,", "Gym B,050 222 2222,gymb.ae,");
    const bytes = enc.encode(csv2);
    const fileId = crypto.randomUUID();
    bucket.objects.set(`k2`, bytes);
    const prev = await core.prepare("SELECT analysis FROM import_files WHERE job_id = ?").bind(first.jobId).first<{ analysis: string }>();
    const mapping = await core.prepare("SELECT mapping FROM import_jobs WHERE id = ?").bind(first.jobId).first<{ mapping: string }>();
    const m = JSON.parse(mapping!.mapping);
    await core.batch([
      core.prepare("INSERT INTO import_files (id, job_id, kind, format, r2_key, original_name, size_bytes, status, analysis, created_at) VALUES (?, ?, 'original', 'csv', 'k2', 'gyms.csv', ?, 'uploaded', ?, ?)").bind(fileId, ids, bytes.length, prev!.analysis, new Date().toISOString()),
      core.prepare("UPDATE import_jobs SET mapping = ? WHERE id = ?").bind(JSON.stringify({ catalogVersion: 1, files: { [fileId]: Object.values(m.files)[0] } }), ids),
    ]);
    for (const to of ["uploaded", "analyzing", "mapping"] as const) await transitionJob(core, { jobId: ids, to, actor: admin });
    await startValidation({ core, intake, bucket, workflow }, ids, admin);
    await runAll(await loadPlan(core, ids, "validate"));
    const p = JSON.parse((await core.prepare("SELECT profile FROM import_jobs WHERE id = ?").bind(ids).first<{ profile: string }>())!.profile) as Profile;
    expect(p.totals).toMatchObject({ created: 0, updated: 1, unchanged: 2 });

    await startImport({ core, workflow }, ids, admin);
    await runAll(await loadPlan(core, ids, "import"));
    expect(await getJob(core, ids)).toMatchObject({ status: "completed", rowsUpdated: 1 });
    expect((await intake.prepare("SELECT count(*) AS c FROM staged_records").first<{ c: number }>())?.c).toBe(3);
    const gymB = await intake.prepare("SELECT fields, job_id, first_job_id FROM staged_records WHERE record_key LIKE '%gym b'").first<{ fields: string; job_id: string; first_job_id: string }>();
    expect(JSON.parse(gymB!.fields)["business.domain"]).toBe("gymb.ae");
    expect(gymB).toMatchObject({ job_id: ids, first_job_id: first.jobId });
  });

  it("a chunk that's retried after committing is never applied twice", async () => {
    const { jobId } = await validated();
    await startImport({ core, workflow }, jobId, admin);
    const plan = await loadPlan(core, jobId, "import");
    const f = plan.files[0];
    // Two attempts at the same first chunk, as after a lost acknowledgement.
    const [a, b] = await Promise.all([
      processChunk(plan, f, { core, intake, bucket, privacy, chunkBytes: 64 }),
      processChunk(plan, f, { core, intake, bucket, privacy, chunkBytes: 64 }),
    ]);
    expect(a.rows).toBe(b.rows);
    expect((await getCheckpoint(intake, jobId, "import", f.id))?.chunksDone).toBe(1);
    for (let i = 0; i < 100; i++) if ((await processChunk(plan, f, { core, intake, bucket, privacy, chunkBytes: 64 })).done) break;
    await finishRun(core, intake, plan);
    expect(await getJob(core, jobId)).toMatchObject({ status: "completed", rowsDuplicate: 1 });
    expect((await intake.prepare("SELECT count(*) AS c FROM staged_records").first<{ c: number }>())?.c).toBe(3);
  });

  it("a failed import resumes from its checkpoint", async () => {
    const { jobId } = await validated();
    await startImport({ core, workflow }, jobId, admin);
    const plan = await loadPlan(core, jobId, "import");
    await processChunk(plan, plan.files[0], { core, intake, bucket, privacy, chunkBytes: 64 });
    await failRun(core, { jobId, run: "import" }, "Network error");
    expect(await getJob(core, jobId)).toMatchObject({ status: "failed", statusReason: "Network error" });
    expect(await startImport({ core, workflow }, jobId, admin)).toEqual({ ok: true });
    const before = (await getCheckpoint(intake, jobId, "import", plan.files[0].id))!.chunksDone;
    expect(before).toBe(1);
    await runAll(await loadPlan(core, jobId, "import"));
    expect(await getJob(core, jobId)).toMatchObject({ status: "completed", rowsProcessed: 6 });
    expect((await intake.prepare("SELECT count(*) AS c FROM staged_records").first<{ c: number }>())?.c).toBe(3);
  });

  it("can't import before validation, or without background processing", async () => {
    const { jobId } = await setupJob();
    expect(await startImport({ core, workflow }, jobId, admin)).toMatchObject({ ok: false, status: 409 });
    expect(await startValidation({ core, intake, bucket, workflow: undefined }, jobId, admin)).toMatchObject({ ok: false, status: 503 });
  });
});

describe("imported records view and export", () => {
  it("lists every stored column in mapping order and exports safe CSV", async () => {
    const { recordColumns, listJobRecords, countJobRecords, displayValue, csvSafe, recordCsvLine, recordsCsvHeader } = await import("./records");
    const ids = await setupJob();
    await startValidation({ core, intake, bucket, workflow }, ids.jobId, admin);
    await runAll(await loadPlan(core, ids.jobId, "validate"));
    await startImport({ core, workflow }, ids.jobId, admin);
    await runAll(await loadPlan(core, ids.jobId, "import"));

    const mapping = JSON.parse((await core.prepare("SELECT mapping FROM import_jobs WHERE id = ?").bind(ids.jobId).first<{ mapping: string }>())!.mapping);
    const cols = recordColumns("local", mapping);
    expect(cols.map((c) => c.label)).toEqual(["Business name", "Phone", "Website", "Domain", "Emirate", "Main category", "Email", "Logo URL"]);
    expect(cols.at(-1)?.kind).toBe("extra");

    expect(await countJobRecords(intake, ids.jobId)).toBe(3);
    const p1 = await listJobRecords(intake, ids.jobId, { limit: 2 });
    const p2 = await listJobRecords(intake, ids.jobId, { limit: 2, after: p1.next! });
    expect([...p1.records, ...p2.records].map((r) => r.rowNumber)).toEqual([1, 2, 7]);
    expect(p2.next).toBeNull();
    const first = p1.records[0];
    // Contact values are masked while the legal basis is unreviewed (L3).
    expect(cols.map((c) => displayValue(c, first))).toEqual(["Gym A", "•••• ••11", "https://gyma.ae", "gyma.ae", "Dubai", "Gym", "•••@•••.ae", "https://logo/a"]);

    expect(csvSafe("=HYPERLINK(\"x\")")).toBe(`"'=HYPERLINK(""x"")"`);
    expect(csvSafe("+971501234567")).toBe("'+971501234567");
    expect(csvSafe("-5")).toBe("'-5");
    expect(csvSafe("@cmd")).toBe("'@cmd");
    expect(csvSafe("a,b")).toBe('"a,b"');
    expect(recordsCsvHeader(cols)).toContain("Logo URL (extra)");
    expect(recordCsvLine(cols, first)).toBe("1,Gym A,•••• ••11,https://gyma.ae,gyma.ae,Dubai,Gym,•••@•••.ae,https://logo/a\n");
  });
});
