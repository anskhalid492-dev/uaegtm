// Press & Media Kit (C-144): every read and change behind /press and Admin → Marketing → Press & Media Kit.
// Workflow for items, facts, product areas and results: draft → pending → approved → published → archived.
// Only published rows reach the public page, the public file route and the ZIP package. Any content edit of a
// row that has left draft returns it to draft (off the public page) until it is approved and published again,
// so an unreviewed change is never public. The four company texts keep their published version live while a
// new draft moves through review. Every change is version-checked and audited in the same batch.
import { auditStatement, type AuditAction } from "@/lib/audit/log";
import { videoOf } from "@/lib/help/markdown";
import { newId, nowIso, type Db } from "@/lib/db/types";
import { BRAND_KINDS, inspectUpload, type Kind } from "./files";

export const STATUSES = ["draft", "pending", "approved", "published", "archived"] as const;
export type Status = (typeof STATUSES)[number];
export const STATUS_LABEL: Record<Status, string> = { draft: "Draft", pending: "Pending approval", approved: "Approved", published: "Published", archived: "Archived" };
/** Allowed moves: submit, approve, send back, publish, unpublish (back to approved), archive, restore. */
export const MOVES: Record<Status, Status[]> = {
  draft: ["pending", "archived"],
  pending: ["approved", "draft"],
  approved: ["published", "draft"],
  published: ["approved", "archived"],
  archived: ["draft"],
};
export const TEXT_KEYS = ["one_line", "short", "full", "usage"] as const;
export type TextKey = (typeof TEXT_KEYS)[number];
export const TEXT_LABEL: Record<TextKey, string> = { one_line: "One-line description", short: "Short description", full: "Full description", usage: "Asset usage guidelines" };
export const TEXT_LIMIT: Record<TextKey, number> = { one_line: 240, short: 1200, full: 6000, usage: 4000 };
export const CATEGORIES = ["Dashboard", "B2B Intelligence", "Local Business Intelligence", "Opportunity Finder", "Habibi Research Assistant", "Workspace & Teams"];

export type Fail = { ok: false; status: number; error: string };
const fail = (status: number, error: string): Fail => ({ ok: false, status, error });
type Ok<T = object> = { ok: true } & T;

export type Item = {
  id: string; kind: Kind; title: string; description: string; caption: string; alt: string; category: string; background: "light" | "dark" | "any";
  source: "official" | "upload" | "external"; staticPath: string | null; r2Key: string | null; externalUrl: string | null; thumbKey: string | null;
  filename: string; contentType: string; format: string; bytes: number; width: number | null; height: number | null; durationSeconds: number | null;
  downloadable: boolean; inPackage: boolean; position: number; status: Status; version: number; downloads: number; updatedAt: string; updatedBy: string; publishedAt: string | null;
};
type ItemRow = Record<string, unknown>;
const toItem = (r: ItemRow): Item => ({
  id: r.id as string, kind: r.kind as Kind, title: r.title as string, description: r.description as string, caption: r.caption as string, alt: r.alt as string, category: r.category as string,
  background: r.background as Item["background"], source: r.source as Item["source"], staticPath: (r.static_path as string) ?? null, r2Key: (r.r2_key as string) ?? null, externalUrl: (r.external_url as string) ?? null,
  thumbKey: (r.thumb_key as string) ?? null, filename: r.filename as string, contentType: r.content_type as string, format: r.format as string, bytes: r.bytes as number,
  width: (r.width as number) ?? null, height: (r.height as number) ?? null, durationSeconds: (r.duration_seconds as number) ?? null, downloadable: !!r.downloadable, inPackage: !!r.in_package,
  position: r.position as number, status: r.status as Status, version: r.version as number, downloads: r.downloads as number, updatedAt: r.updated_at as string, updatedBy: r.updated_by as string, publishedAt: (r.published_at as string) ?? null,
});
export type Text = { key: TextKey; published: string | null; publishedAt: string | null; publishedBy: string | null; draft: string | null; draftStatus: "draft" | "pending" | "approved" | null; version: number; updatedAt: string; updatedBy: string };
export type Fact = { id: string; kind: "fact" | "social"; label: string; value: string; href: string | null; position: number; status: Status; version: number; updatedAt: string; updatedBy: string };
export type Product = { id: string; name: string; summary: string; helps: string; screenshotId: string | null; href: string | null; position: number; status: Status; version: number; updatedAt: string; updatedBy: string };
export type Case = { id: string; title: string; organisation: string; description: string; metric: string; period: string; source: string; attribution: "company" | "customer"; link: string | null; imageId: string | null; position: number; status: Status; version: number; updatedAt: string; updatedBy: string };
export type Package = { id: string; version: number; status: "building" | "ready" | "published" | "failed" | "superseded"; r2Key: string | null; bytes: number | null; files: number | null; manifest: { path: string; bytes: number }[]; error: string | null; downloads: number; createdAt: string; createdBy: string; builtAt: string | null; publishedAt: string | null; publishedBy: string | null };

const camel = (r: Record<string, unknown>) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k.replace(/_([a-z])/g, (_, c: string) => c.toUpperCase()), v]));
const toPackage = (r: Record<string, unknown>): Package => ({ ...(camel(r) as unknown as Package), manifest: r.manifest ? (JSON.parse(r.manifest as string) as Package["manifest"]) : [] });

// ---------------------------------------------------------------- reads

export async function items(core: Db, f: { kinds?: Kind[]; status?: Status } = {}): Promise<Item[]> {
  const where: string[] = [], binds: unknown[] = [];
  if (f.kinds?.length) { where.push(`kind IN (${f.kinds.map(() => "?").join(",")})`); binds.push(...f.kinds); }
  if (f.status) { where.push("status = ?"); binds.push(f.status); }
  const r = await core.prepare(`SELECT * FROM press_items ${where.length ? `WHERE ${where.join(" AND ")}` : ""} ORDER BY kind, position, title`).bind(...binds).all<ItemRow>();
  return r.results.map(toItem);
}
export async function item(core: Db, id: string): Promise<Item | null> {
  const r = await core.prepare("SELECT * FROM press_items WHERE id = ?").bind(id).first<ItemRow>();
  return r ? toItem(r) : null;
}
export async function texts(core: Db): Promise<Record<TextKey, Text | null>> {
  const r = await core.prepare("SELECT * FROM press_texts").all<Record<string, unknown>>();
  const out = Object.fromEntries(TEXT_KEYS.map((k) => [k, null])) as Record<TextKey, Text | null>;
  for (const row of r.results) out[row.key as TextKey] = camel(row) as unknown as Text;
  return out;
}
export async function facts(core: Db, status?: Status): Promise<Fact[]> {
  const r = await core.prepare(`SELECT * FROM press_facts ${status ? "WHERE status = ?" : ""} ORDER BY position, label`).bind(...(status ? [status] : [])).all<Record<string, unknown>>();
  return r.results.map((x) => camel(x) as unknown as Fact);
}
export async function products(core: Db, status?: Status): Promise<Product[]> {
  const r = await core.prepare(`SELECT * FROM press_products ${status ? "WHERE status = ?" : ""} ORDER BY position, name`).bind(...(status ? [status] : [])).all<Record<string, unknown>>();
  return r.results.map((x) => camel(x) as unknown as Product);
}
export async function cases(core: Db, status?: Status): Promise<Case[]> {
  const r = await core.prepare(`SELECT * FROM press_cases ${status ? "WHERE status = ?" : ""} ORDER BY position, title`).bind(...(status ? [status] : [])).all<Record<string, unknown>>();
  return r.results.map((x) => camel(x) as unknown as Case);
}
export async function packages(core: Db): Promise<Package[]> {
  const r = await core.prepare("SELECT * FROM press_packages ORDER BY version DESC LIMIT 50").all<Record<string, unknown>>();
  return r.results.map(toPackage);
}
export async function currentPackage(core: Db): Promise<Package | null> {
  const r = await core.prepare("SELECT * FROM press_packages WHERE status = 'published'").first<Record<string, unknown>>();
  return r ? toPackage(r) : null;
}

/** Everything the public page shows: published rows only; screenshots and images only when they're published too. */
export async function publicKit(core: Db) {
  const [all, t, f, p, c, pkg] = await Promise.all([items(core, { status: "published" }), texts(core), facts(core, "published"), products(core, "published"), cases(core, "published"), currentPackage(core)]);
  const byId = new Map(all.map((i) => [i.id, i]));
  const caseImages = c.map((x) => x.imageId).filter((id): id is string => !!id);
  const images = caseImages.length ? await core.prepare(`SELECT * FROM press_items WHERE kind = 'case_image' AND id IN (${caseImages.map(() => "?").join(",")})`).bind(...caseImages).all<ItemRow>() : { results: [] };
  const caseImage = new Map(images.results.map((r) => [r.id as string, toItem(r)]));
  return {
    brand: all.filter((i) => BRAND_KINDS.includes(i.kind)).sort((a, b) => BRAND_KINDS.indexOf(a.kind) - BRAND_KINDS.indexOf(b.kind) || a.position - b.position),
    guidelines: all.filter((i) => i.kind === "guideline"),
    screenshots: all.filter((i) => i.kind === "screenshot"),
    videos: all.filter((i) => i.kind === "video"),
    texts: Object.fromEntries(TEXT_KEYS.map((k) => [k, t[k]?.published ?? null])) as Record<TextKey, string | null>,
    facts: f,
    products: p.map((x) => ({ ...x, screenshot: x.screenshotId ? (byId.get(x.screenshotId) ?? null) : null })),
    cases: c.map((x) => ({ ...x, image: x.imageId ? (caseImage.get(x.imageId) ?? null) : null })),
    package: pkg,
  };
}

/** A file the public may fetch: a published item, or the image of a published result. */
export async function publicFile(core: Db, id: string): Promise<Item | null> {
  const r = await core
    .prepare("SELECT * FROM press_items WHERE id = ? AND kind <> 'case_image' AND status = 'published' UNION ALL SELECT i.* FROM press_items i JOIN press_cases c ON c.image_id = i.id WHERE i.id = ? AND i.kind = 'case_image' AND c.status = 'published' LIMIT 1")
    .bind(id, id)
    .first<ItemRow>();
  return r ? toItem(r) : null;
}
export async function countDownload(core: Db, id: string) {
  await core.prepare("UPDATE press_items SET downloads = downloads + 1 WHERE id = ? AND status = 'published'").bind(id).run();
}
export async function countPackageDownload(core: Db, id: string) {
  await core.prepare("UPDATE press_packages SET downloads = downloads + 1 WHERE id = ?").bind(id).run();
}

/** Admin overview: real counts only. */
export async function overview(core: Db) {
  const [byStatus, last, pkg, dl] = await Promise.all([
    core.prepare("SELECT status, COUNT(*) AS n FROM press_items WHERE kind <> 'case_image' GROUP BY status").all<{ status: Status; n: number }>(),
    // D1 allows only a few compound SELECT terms, so each table is read on its own.
    Promise.all([["press_items", "updated_at"], ["press_texts", "updated_at"], ["press_facts", "updated_at"], ["press_products", "updated_at"], ["press_cases", "updated_at"], ["press_packages", "created_at"]].map(([t, c]) => core.prepare(`SELECT MAX(${c}) AS at FROM ${t}`).first<{ at: string | null }>())).then((rows) => ({ at: rows.map((r) => r?.at ?? "").sort().pop() || null })),
    currentPackage(core),
    core.prepare("SELECT (SELECT COALESCE(SUM(downloads), 0) FROM press_items) AS files, (SELECT COALESCE(SUM(downloads), 0) FROM press_packages) AS packages").first<{ files: number; packages: number }>(),
  ]);
  const counts = Object.fromEntries(STATUSES.map((s) => [s, 0])) as Record<Status, number>;
  for (const r of byStatus.results) counts[r.status] = r.n;
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  const downloads = await core.prepare("SELECT COUNT(*) AS n FROM press_items WHERE status = 'published' AND downloadable = 1 AND kind <> 'case_image' AND source <> 'external'").first<{ n: number }>();
  return { total, counts, available: downloads?.n ?? 0, lastUpdated: last?.at ?? null, package: pkg, fileDownloads: dl?.files ?? 0, packageDownloads: dl?.packages ?? 0 };
}

// ---------------------------------------------------------------- validation

const clip = (v: unknown, n: number) => (typeof v === "string" ? v.replace(/\r\n/g, "\n").trim().slice(0, n) : "");
const oneLine = (v: unknown, n: number) => clip(v, n).replace(/\s+/g, " ");
/** A link on this site (/path) or an https address. */
export function cleanLink(v: unknown, allowExternal = true): string | null | undefined {
  const s = oneLine(v, 500);
  if (!s) return null;
  if (/^\/(?!\/)[^\s]*$/.test(s)) return s;
  if (allowExternal && /^https:\/\/[^\s/]+\.[^\s]+$/.test(s)) return s;
  return undefined;
}
const BACKGROUNDS = ["light", "dark", "any"] as const;

export type ItemMeta = { title: string; description: string; caption: string; alt: string; category: string; background: Item["background"]; durationSeconds: number | null };
export function cleanMeta(raw: unknown, kind: Kind): ItemMeta | string {
  const o = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const title = oneLine(o.title, 120);
  if (!title) return "Give it a name.";
  const background = BACKGROUNDS.includes(o.background as never) ? (o.background as Item["background"]) : "any";
  const category = oneLine(o.category, 60);
  if (kind === "screenshot" && category && !CATEGORIES.includes(category)) return "Choose one of the listed categories.";
  let durationSeconds: number | null = null;
  if (o.duration !== undefined && o.duration !== null && o.duration !== "") {
    durationSeconds = parseDuration(String(o.duration));
    if (durationSeconds === null) return "Enter the duration as minutes:seconds, for example 2:45.";
  }
  return { title, description: clip(o.description, 600), caption: oneLine(o.caption, 300), alt: oneLine(o.alt, 300), category, background, durationSeconds };
}
export function parseDuration(s: string): number | null {
  const m = s.trim().match(/^(?:(\d{1,2}):)?(\d{1,3}):([0-5]\d)$/) ?? s.trim().match(/^()()(\d{1,5})$/);
  if (!m) return null;
  const secs = Number(m[1] || 0) * 3600 + Number(m[2] || 0) * 60 + Number(m[3]);
  return secs >= 1 && secs <= 36000 ? secs : null;
}
export const durationText = (s: number | null) => (s === null ? "" : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`);

/** What stops an item from being published, or null. */
export function itemProblem(i: Item): string | null {
  if (i.kind === "case_image") return "Result images are shown with their result; publish the result instead.";
  if ((i.kind === "screenshot" || BRAND_KINDS.includes(i.kind)) && !i.alt) return "Add alt text before publishing.";
  if (i.kind === "screenshot" && !i.category) return "Choose a category before publishing.";
  if (i.kind === "video" && !i.description) return "Add a description before publishing.";
  if (i.kind === "video" && i.source === "upload" && !i.thumbKey) return "Upload a thumbnail before publishing.";
  return null;
}

// ---------------------------------------------------------------- writes: items

const audit = (core: Db, admin: string, action: AuditAction, type: string, id: string, detail?: Record<string, unknown>, at?: string) => auditStatement(core, { actor: admin, action, targetType: type, targetId: id, detail }, at);
const stale = (by: string) => fail(409, `This was changed by ${by} since you opened it. Reload and try again.`);
/** A content edit sends anything past draft back to draft. */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
const afterEdit = (_from: Status): Status => "draft";

type Put = (key: string, bytes: Uint8Array, contentType: string) => Promise<void>;
type Del = (key: string) => Promise<void>;

/** Adds an uploaded file as a new draft item. */
export async function addUpload(core: Db, put: Put, admin: string, kind: Kind, bytes: Uint8Array, filename: string, rawMeta: unknown): Promise<Ok<{ id: string }> | Fail> {
  if (!KINDS_SET.has(kind)) return fail(400, "Unknown kind of file.");
  const check = inspectUpload(kind, bytes);
  if (!check.ok) return fail(400, check.error);
  const meta = cleanMeta(rawMeta, kind);
  if (typeof meta === "string") return fail(400, meta);
  const id = newId();
  const key = `press/${id}/1`;
  await put(key, bytes, check.file.contentType);
  const at = nowIso();
  const pos = await nextPosition(core, kind);
  await core.batch([
    core
      .prepare("INSERT INTO press_items (id, kind, title, description, caption, alt, category, background, source, r2_key, filename, content_type, format, bytes, width, height, duration_seconds, downloadable, position, status, created_at, created_by, updated_at, updated_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'upload', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'draft', ?, ?, ?, ?)")
      .bind(id, kind, meta.title, meta.description, meta.caption, meta.alt, meta.category, meta.background, key, cleanName(filename, check.file.format), check.file.contentType, check.file.format, bytes.length, check.file.width, check.file.height, meta.durationSeconds, kind === "video" ? 0 : 1, pos, at, admin, at, admin),
    audit(core, admin, "press.item_added", "press_item", id, { kind, format: check.file.format, bytes: bytes.length }, at),
  ]);
  return { ok: true, id };
}
const KINDS_SET = new Set<Kind>(["logo", "symbol", "icon", "guideline", "screenshot", "video", "case_image"]);
async function nextPosition(core: Db, kind: Kind) {
  const r = await core.prepare("SELECT COALESCE(MAX(position), 0) + 1 AS p FROM press_items WHERE kind = ?").bind(kind).first<{ p: number }>();
  return r?.p ?? 1;
}
/** A download name: the uploaded name cleaned, with the extension that matches the file's real type. */
export function cleanName(name: string, format: string) {
  const ext = format.toLowerCase();
  const base = name.normalize("NFKD").replace(/\.[^.]*$/, "").replace(/[^\w-]+/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "").slice(0, 80) || "uaegtm-press-file";
  return `${base}.${ext}`;
}

/** Adds a YouTube or Vimeo video by its page address (watched there, never downloaded from here). */
export async function addExternalVideo(core: Db, admin: string, url: string, rawMeta: unknown): Promise<Ok<{ id: string }> | Fail> {
  const v = videoOf(url);
  if (!v) return fail(400, "Use a YouTube or Vimeo video address.");
  const meta = cleanMeta(rawMeta, "video");
  if (typeof meta === "string") return fail(400, meta);
  const id = newId();
  const at = nowIso();
  const pos = await nextPosition(core, "video");
  await core.batch([
    core
      .prepare("INSERT INTO press_items (id, kind, title, description, caption, alt, category, background, source, external_url, filename, content_type, format, duration_seconds, downloadable, in_package, position, status, created_at, created_by, updated_at, updated_by) VALUES (?, 'video', ?, ?, ?, ?, '', 'any', 'external', ?, '', '', ?, ?, 0, 0, ?, 'draft', ?, ?, ?, ?)")
      .bind(id, meta.title, meta.description, meta.caption, meta.alt, url.trim(), v.provider === "youtube" ? "YouTube" : "Vimeo", meta.durationSeconds, pos, at, admin, at, admin),
    audit(core, admin, "press.item_added", "press_item", id, { kind: "video", provider: v.provider }, at),
  ]);
  return { ok: true, id };
}

/** Edits an item's text. Anything past draft returns to draft until it's published again. */
export async function updateItem(core: Db, admin: string, id: string, baseVersion: number, rawMeta: unknown): Promise<Ok<{ version: number; status: Status }> | Fail> {
  const cur = await item(core, id);
  if (!cur) return fail(404, "That file doesn't exist.");
  if (cur.version !== baseVersion) return stale(cur.updatedBy);
  const meta = cleanMeta(rawMeta, cur.kind);
  if (typeof meta === "string") return fail(400, meta);
  const at = nowIso();
  const status = afterEdit(cur.status);
  const r = await core.batch([
    core
      .prepare("UPDATE press_items SET title = ?, description = ?, caption = ?, alt = ?, category = ?, background = ?, duration_seconds = ?, status = ?, version = version + 1, updated_at = ?, updated_by = ? WHERE id = ? AND version = ?")
      .bind(meta.title, meta.description, meta.caption, meta.alt, meta.category, meta.background, meta.durationSeconds, status, at, admin, id, baseVersion),
    audit(core, admin, "press.item_changed", "press_item", id, { from: cur.status, to: status }, at),
  ]);
  if (!r[0].meta.changes) return stale("someone else");
  return { ok: true, version: baseVersion + 1, status };
}

/** Download and package switches: they never make anything public, so the status stays. */
export async function setFlags(core: Db, admin: string, id: string, baseVersion: number, flags: { downloadable?: boolean; inPackage?: boolean }): Promise<Ok<{ version: number }> | Fail> {
  const cur = await item(core, id);
  if (!cur) return fail(404, "That file doesn't exist.");
  if (cur.version !== baseVersion) return stale(cur.updatedBy);
  if (cur.source === "external" && (flags.downloadable || flags.inPackage)) return fail(400, "Linked videos are watched on YouTube or Vimeo and can't be downloaded or packaged.");
  const downloadable = flags.downloadable ?? cur.downloadable, inPackage = flags.inPackage ?? cur.inPackage;
  const at = nowIso();
  const r = await core.batch([
    core.prepare("UPDATE press_items SET downloadable = ?, in_package = ?, version = version + 1, updated_at = ?, updated_by = ? WHERE id = ? AND version = ?").bind(downloadable ? 1 : 0, inPackage ? 1 : 0, at, admin, id, baseVersion),
    audit(core, admin, "press.item_changed", "press_item", id, { downloadable, inPackage }, at),
  ]);
  if (!r[0].meta.changes) return stale("someone else");
  return { ok: true, version: baseVersion + 1 };
}

/** Replaces an uploaded file (same kind, checked again). Returns the item to draft. Official files are rebuilt from scripts/brand. */
export async function replaceFile(core: Db, put: Put, del: Del, admin: string, id: string, baseVersion: number, bytes: Uint8Array, filename: string, thumb = false): Promise<Ok<{ version: number }> | Fail> {
  const cur = await item(core, id);
  if (!cur) return fail(404, "That file doesn't exist.");
  if (cur.version !== baseVersion) return stale(cur.updatedBy);
  if (thumb ? cur.kind !== "video" : cur.source !== "upload") return fail(400, thumb ? "Only videos have thumbnails." : "Official brand files are replaced by rebuilding them (scripts/brand), not by upload.");
  const check = inspectUpload(thumb ? "thumb" : cur.kind, bytes);
  if (!check.ok) return fail(400, check.error);
  const next = cur.version + 1;
  const key = `press/${id}/${thumb ? "thumb-" : ""}${next}`;
  await put(key, bytes, check.file.contentType);
  const at = nowIso();
  const stmt = thumb
    ? core.prepare("UPDATE press_items SET thumb_key = ?, status = ?, version = ?, updated_at = ?, updated_by = ? WHERE id = ? AND version = ?").bind(key, afterEdit(cur.status), next, at, admin, id, baseVersion)
    : core
        .prepare("UPDATE press_items SET r2_key = ?, filename = ?, content_type = ?, format = ?, bytes = ?, width = ?, height = ?, status = ?, version = ?, updated_at = ?, updated_by = ? WHERE id = ? AND version = ?")
        .bind(key, cleanName(filename, check.file.format), check.file.contentType, check.file.format, bytes.length, check.file.width, check.file.height, afterEdit(cur.status), next, at, admin, id, baseVersion);
  const r = await core.batch([stmt, audit(core, admin, "press.item_file_replaced", "press_item", id, { thumb, format: check.file.format, bytes: bytes.length }, at)]);
  if (!r[0].meta.changes) {
    await del(key);
    return stale("someone else");
  }
  const old = thumb ? cur.thumbKey : cur.r2Key;
  if (old && old !== key) await del(old).catch(() => {});
  return { ok: true, version: next };
}

export async function moveItem(core: Db, admin: string, id: string, baseVersion: number, to: Status): Promise<Ok<{ version: number }> | Fail> {
  const cur = await item(core, id);
  if (!cur) return fail(404, "That file doesn't exist.");
  if (cur.version !== baseVersion) return stale(cur.updatedBy);
  if (!MOVES[cur.status].includes(to)) return fail(400, `A ${STATUS_LABEL[cur.status].toLowerCase()} item can't move to ${STATUS_LABEL[to].toLowerCase()}.`);
  if (to === "published" || to === "pending") {
    const problem = itemProblem(cur);
    if (problem) return fail(400, problem);
  }
  const at = nowIso();
  const r = await core.batch([
    core.prepare("UPDATE press_items SET status = ?, published_at = CASE WHEN ? = 'published' THEN ? ELSE published_at END, version = version + 1, updated_at = ?, updated_by = ? WHERE id = ? AND version = ?").bind(to, to, at, at, admin, id, baseVersion),
    audit(core, admin, "press.item_status", "press_item", id, { from: cur.status, to }, at),
  ]);
  if (!r[0].meta.changes) return stale("someone else");
  return { ok: true, version: baseVersion + 1 };
}

export async function reorder(core: Db, admin: string, kind: Kind, ids: string[]): Promise<Ok | Fail> {
  const unique = [...new Set(ids)].slice(0, 200);
  if (!unique.length) return fail(400, "Nothing to reorder.");
  const have = await core.prepare(`SELECT id FROM press_items WHERE kind = ? AND id IN (${unique.map(() => "?").join(",")})`).bind(kind, ...unique).all<{ id: string }>();
  if (have.results.length !== unique.length) return fail(400, "The list changed. Reload and try again.");
  const at = nowIso();
  await core.batch([...unique.map((id, i) => core.prepare("UPDATE press_items SET position = ? WHERE id = ?").bind(i + 1, id)), audit(core, admin, "press.items_reordered", "press_items", kind, { count: unique.length }, at)]);
  return { ok: true };
}

/** Deletes an uploaded or linked item that isn't public. Official files can only be archived. */
export async function deleteItem(core: Db, del: Del, admin: string, id: string, confirmTitle: string): Promise<Ok | Fail> {
  const cur = await item(core, id);
  if (!cur) return fail(404, "That file doesn't exist.");
  if (cur.source === "official") return fail(400, "Official brand files ship with the site. Archive them instead.");
  if (cur.status === "published") return fail(409, "Unpublish it before deleting.");
  if (confirmTitle.trim() !== cur.title) return fail(400, "Type the name exactly to confirm.");
  const at = nowIso();
  await core.batch([
    core.prepare("UPDATE press_products SET screenshot_id = NULL WHERE screenshot_id = ?").bind(id),
    core.prepare("UPDATE press_cases SET image_id = NULL WHERE image_id = ?").bind(id),
    core.prepare("DELETE FROM press_items WHERE id = ?").bind(id),
    audit(core, admin, "press.item_deleted", "press_item", id, { kind: cur.kind }, at),
  ]);
  for (const k of [cur.r2Key, cur.thumbKey]) if (k) await del(k).catch(() => {});
  return { ok: true };
}

// ---------------------------------------------------------------- writes: texts

export async function saveText(core: Db, admin: string, key: TextKey, baseVersion: number, body: unknown): Promise<Ok<{ version: number }> | Fail> {
  if (!TEXT_KEYS.includes(key)) return fail(400, "Unknown description.");
  const text = clip(body, TEXT_LIMIT[key] + 1);
  if (!text) return fail(400, "Write the text first.");
  if (text.length > TEXT_LIMIT[key]) return fail(400, `Keep it under ${TEXT_LIMIT[key]} characters.`);
  if (key === "one_line" && text.includes("\n")) return fail(400, "The one-line description must be a single line.");
  const cur = (await texts(core))[key];
  const at = nowIso();
  if (!cur) {
    await core.batch([
      core.prepare("INSERT INTO press_texts (key, draft, draft_status, version, updated_at, updated_by) VALUES (?, ?, 'draft', 1, ?, ?)").bind(key, text, at, admin),
      audit(core, admin, "press.text_saved", "press_text", key, { length: text.length }, at),
    ]);
    return { ok: true, version: 1 };
  }
  if (cur.version !== baseVersion) return stale(cur.updatedBy);
  const r = await core.batch([
    core.prepare("UPDATE press_texts SET draft = ?, draft_status = 'draft', version = version + 1, updated_at = ?, updated_by = ? WHERE key = ? AND version = ?").bind(text, at, admin, key, baseVersion),
    audit(core, admin, "press.text_saved", "press_text", key, { length: text.length }, at),
  ]);
  if (!r[0].meta.changes) return stale("someone else");
  return { ok: true, version: baseVersion + 1 };
}

/** Moves a text's draft: submit, approve, send back, publish (replaces the live text) or discard. */
export async function moveText(core: Db, admin: string, key: TextKey, baseVersion: number, to: "pending" | "approved" | "draft" | "publish" | "discard"): Promise<Ok<{ version: number }> | Fail> {
  const cur = (await texts(core))[key];
  if (!cur || cur.draft === null) return fail(400, "There's no draft to change.");
  if (cur.version !== baseVersion) return stale(cur.updatedBy);
  const allowed: Record<string, string[]> = { draft: ["pending", "discard"], pending: ["approved", "draft", "discard"], approved: ["publish", "draft", "discard"] };
  if (!allowed[cur.draftStatus!].includes(to)) return fail(400, "That step isn't available for this draft.");
  if (to === "discard" && cur.published === null) return fail(400, "This text has never been published, so the draft is all there is. Edit it instead.");
  const at = nowIso();
  const stmt =
    to === "publish"
      ? core.prepare("UPDATE press_texts SET published = draft, published_at = ?, published_by = ?, draft = NULL, draft_status = NULL, version = version + 1, updated_at = ?, updated_by = ? WHERE key = ? AND version = ?").bind(at, admin, at, admin, key, baseVersion)
      : to === "discard"
        ? core.prepare("UPDATE press_texts SET draft = NULL, draft_status = NULL, version = version + 1, updated_at = ?, updated_by = ? WHERE key = ? AND version = ?").bind(at, admin, key, baseVersion)
        : core.prepare("UPDATE press_texts SET draft_status = ?, version = version + 1, updated_at = ?, updated_by = ? WHERE key = ? AND version = ?").bind(to, at, admin, key, baseVersion);
  const r = await core.batch([stmt, audit(core, admin, "press.text_status", "press_text", key, { from: cur.draftStatus, to }, at)]);
  if (!r[0].meta.changes) return stale("someone else");
  return { ok: true, version: baseVersion + 1 };
}

// ---------------------------------------------------------------- writes: facts, product areas, results

type RowTable = "press_facts" | "press_products" | "press_cases";
const ROW: Record<RowTable, { action: AuditAction; type: string; name: string }> = {
  press_facts: { action: "press.fact_changed", type: "press_fact", name: "fact" },
  press_products: { action: "press.product_changed", type: "press_product", name: "product area" },
  press_cases: { action: "press.case_changed", type: "press_case", name: "result" },
};

export function cleanFact(raw: unknown): { kind: Fact["kind"]; label: string; value: string; href: string | null } | string {
  const o = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const label = oneLine(o.label, 60), value = oneLine(o.value, 300);
  if (!label || !value) return "Give the fact a label and a value.";
  const href = cleanLink(o.href);
  if (href === undefined) return "Links must start with https:// or /.";
  const kind = o.kind === "social" ? "social" : "fact";
  if (kind === "social" && !href?.startsWith("https://")) return "Social profiles need their https:// address.";
  return { kind, label, value, href };
}
export async function cleanProduct(core: Db, raw: unknown): Promise<{ name: string; summary: string; helps: string; screenshotId: string | null; href: string | null } | string> {
  const o = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const name = oneLine(o.name, 80), summary = clip(o.summary, 400), helps = clip(o.helps, 400);
  if (!name || !summary) return "Give the product area a name and a description.";
  const href = cleanLink(o.href, false);
  if (href === undefined) return "Product links must be a page on this site, starting with /.";
  const screenshotId = typeof o.screenshotId === "string" && o.screenshotId ? o.screenshotId : null;
  if (screenshotId && !(await core.prepare("SELECT 1 FROM press_items WHERE id = ? AND kind = 'screenshot'").bind(screenshotId).first())) return "Choose one of the screenshots.";
  return { name, summary, helps, screenshotId, href };
}
export async function cleanCase(core: Db, raw: unknown): Promise<Omit<Case, "id" | "position" | "status" | "version" | "updatedAt" | "updatedBy"> | string> {
  const o = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const title = oneLine(o.title, 120);
  if (!title) return "Give the result a title.";
  const link = cleanLink(o.link);
  if (link === undefined) return "Links must start with https:// or /.";
  const imageId = typeof o.imageId === "string" && o.imageId ? o.imageId : null;
  if (imageId && !(await core.prepare("SELECT 1 FROM press_items WHERE id = ? AND kind = 'case_image'").bind(imageId).first())) return "Upload the image for this result first.";
  return { title, organisation: oneLine(o.organisation, 120), description: clip(o.description, 1200), metric: oneLine(o.metric, 120), period: oneLine(o.period, 120), source: oneLine(o.source, 300), attribution: o.attribution === "customer" ? "customer" : "company", link, imageId };
}
/** A result is never published without its evidence. */
export function caseProblem(c: Pick<Case, "description" | "metric" | "period" | "source">): string | null {
  if (!c.description) return "Describe the result before it goes for approval.";
  if (!c.source) return "Name the source of the result (where the evidence is) before it goes for approval.";
  if (c.metric && !c.period) return "Give the measurement period for the metric.";
  return null;
}

async function rowOf(core: Db, table: RowTable, id: string) {
  return core.prepare(`SELECT * FROM ${table} WHERE id = ?`).bind(id).first<Record<string, unknown>>();
}

export async function saveRow(core: Db, admin: string, table: RowTable, id: string | null, baseVersion: number, raw: unknown): Promise<Ok<{ id: string; version: number }> | Fail> {
  const clean = table === "press_facts" ? cleanFact(raw) : table === "press_products" ? await cleanProduct(core, raw) : await cleanCase(core, raw);
  if (typeof clean === "string") return fail(400, clean);
  const cols = Object.keys(clean).map((k) => k.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`));
  const vals = Object.values(clean);
  const at = nowIso();
  if (!id) {
    const nid = newId();
    const pos = (await core.prepare(`SELECT COALESCE(MAX(position), 0) + 1 AS p FROM ${table}`).first<{ p: number }>())?.p ?? 1;
    await core.batch([
      core.prepare(`INSERT INTO ${table} (id, ${cols.join(", ")}, position, status, version, updated_at, updated_by) VALUES (?, ${cols.map(() => "?").join(", ")}, ?, 'draft', 1, ?, ?)`).bind(nid, ...vals, pos, at, admin),
      audit(core, admin, ROW[table].action, ROW[table].type, nid, { created: true }, at),
    ]);
    return { ok: true, id: nid, version: 1 };
  }
  const cur = await rowOf(core, table, id);
  if (!cur) return fail(404, `That ${ROW[table].name} doesn't exist.`);
  if (cur.version !== baseVersion) return stale(cur.updated_by as string);
  const status = afterEdit(cur.status as Status);
  const r = await core.batch([
    core.prepare(`UPDATE ${table} SET ${cols.map((c) => `${c} = ?`).join(", ")}, status = ?, version = version + 1, updated_at = ?, updated_by = ? WHERE id = ? AND version = ?`).bind(...vals, status, at, admin, id, baseVersion),
    audit(core, admin, ROW[table].action, ROW[table].type, id, { from: cur.status, to: status }, at),
  ]);
  if (!r[0].meta.changes) return stale("someone else");
  return { ok: true, id, version: baseVersion + 1 };
}

export async function moveRow(core: Db, admin: string, table: RowTable, id: string, baseVersion: number, to: Status): Promise<Ok<{ version: number }> | Fail> {
  const cur = await rowOf(core, table, id);
  if (!cur) return fail(404, `That ${ROW[table].name} doesn't exist.`);
  if (cur.version !== baseVersion) return stale(cur.updated_by as string);
  const from = cur.status as Status;
  if (!MOVES[from].includes(to)) return fail(400, `A ${STATUS_LABEL[from].toLowerCase()} ${ROW[table].name} can't move to ${STATUS_LABEL[to].toLowerCase()}.`);
  if (table === "press_cases" && (to === "pending" || to === "published")) {
    const problem = caseProblem(camel(cur) as unknown as Case);
    if (problem) return fail(400, problem);
  }
  const at = nowIso();
  const r = await core.batch([
    core.prepare(`UPDATE ${table} SET status = ?, published_at = CASE WHEN ? = 'published' THEN ? ELSE published_at END, version = version + 1, updated_at = ?, updated_by = ? WHERE id = ? AND version = ?`).bind(to, to, at, at, admin, id, baseVersion),
    audit(core, admin, ROW[table].action, ROW[table].type, id, { from, to }, at),
  ]);
  if (!r[0].meta.changes) return stale("someone else");
  return { ok: true, version: baseVersion + 1 };
}

export async function deleteRow(core: Db, admin: string, table: RowTable, id: string): Promise<Ok | Fail> {
  const cur = await rowOf(core, table, id);
  if (!cur) return fail(404, `That ${ROW[table].name} doesn't exist.`);
  if (cur.status === "published") return fail(409, "Unpublish it before deleting.");
  const at = nowIso();
  await core.batch([core.prepare(`DELETE FROM ${table} WHERE id = ?`).bind(id), audit(core, admin, ROW[table].action, ROW[table].type, id, { deleted: true }, at)]);
  return { ok: true };
}

export async function reorderRows(core: Db, admin: string, table: RowTable, ids: string[]): Promise<Ok | Fail> {
  const unique = [...new Set(ids)].slice(0, 200);
  if (!unique.length) return fail(400, "Nothing to reorder.");
  const at = nowIso();
  await core.batch([...unique.map((id, i) => core.prepare(`UPDATE ${table} SET position = ? WHERE id = ?`).bind(i + 1, id)), audit(core, admin, ROW[table].action, ROW[table].type, "order", { count: unique.length }, at)]);
  return { ok: true };
}

// ---------------------------------------------------------------- packages

/** Stale "building" rows (the queue lost them) are failed after this long. */
export const BUILD_TIMEOUT_MS = 15 * 60 * 1000;

export async function startPackage(core: Db, send: (id: string) => Promise<void>, admin: string, now = Date.now()): Promise<Ok<{ id: string; version: number }> | Fail> {
  const building = await core.prepare("SELECT id, created_at FROM press_packages WHERE status = 'building'").all<{ id: string; created_at: string }>();
  for (const b of building.results) {
    if (now - Date.parse(b.created_at) < BUILD_TIMEOUT_MS) return fail(409, "A package is already being built. Wait for it to finish.");
    await core.prepare("UPDATE press_packages SET status = 'failed', error = 'The build stopped without finishing.' WHERE id = ? AND status = 'building'").bind(b.id).run();
  }
  const count = await core.prepare("SELECT COUNT(*) AS n FROM press_items WHERE status = 'published' AND in_package = 1 AND downloadable = 1 AND source <> 'external' AND kind <> 'case_image'").first<{ n: number }>();
  if (!count?.n) return fail(400, "Publish at least one downloadable file before building a package.");
  const id = newId();
  const at = new Date(now).toISOString();
  const version = ((await core.prepare("SELECT COALESCE(MAX(version), 0) AS v FROM press_packages").first<{ v: number }>())?.v ?? 0) + 1;
  await core.batch([
    core.prepare("INSERT INTO press_packages (id, version, status, created_at, created_by) VALUES (?, ?, 'building', ?, ?)").bind(id, version, at, admin),
    audit(core, admin, "press.package_started", "press_package", id, { version }, at),
  ]);
  try {
    await send(id);
  } catch {
    await core.prepare("UPDATE press_packages SET status = 'failed', error = 'The build couldn''t be queued.' WHERE id = ?").bind(id).run();
    return fail(503, "The build couldn't be started. Try again in a minute.");
  }
  return { ok: true, id, version };
}

/** Publishes a built package; the previous one is kept in history as superseded, in the same batch. */
export async function publishPackage(core: Db, admin: string, id: string): Promise<Ok | Fail> {
  const cur = await core.prepare("SELECT status, version FROM press_packages WHERE id = ?").bind(id).first<{ status: string; version: number }>();
  if (!cur) return fail(404, "That package doesn't exist.");
  if (cur.status !== "ready" && cur.status !== "superseded") return fail(400, cur.status === "published" ? "This package is already published." : "Only a successfully built package can be published.");
  const at = nowIso();
  const r = await core.batch([
    core.prepare("UPDATE press_packages SET status = 'superseded' WHERE status = 'published' AND id <> ? AND EXISTS (SELECT 1 FROM press_packages WHERE id = ? AND status IN ('ready', 'superseded'))").bind(id, id),
    core.prepare("UPDATE press_packages SET status = 'published', published_at = ?, published_by = ? WHERE id = ? AND status IN ('ready', 'superseded')").bind(at, admin, id),
    audit(core, admin, "press.package_published", "press_package", id, { version: cur.version }, at),
  ]);
  if (!r[1].meta.changes) return fail(409, "The package changed. Reload and try again.");
  return { ok: true };
}
