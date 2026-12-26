// Press kit ZIP (C-144), built on the queue from published rows only: downloadable files that are marked for
// the package, plus the published descriptions, facts and product areas as text files. Drafts, unapproved rows,
// result images and linked videos are never included. The ZIP streams into private R2 (multipart once it grows
// past one part), so memory stays bounded; the current published package stays live until a new one is published.
import { Zip, ZipDeflate, ZipPassThrough } from "fflate";
import { nowIso, type Db } from "@/lib/db/types";
import { guidelinesText } from "./brand";
import { BRAND_KINDS } from "./files";
import { facts, items, products, texts, type Item } from "./service";

export const ROOT = "UAEGTM-Press-Kit";
const PART = 8 * 1024 * 1024;
export const MAX_PACKAGE_BYTES = 400 * 1024 * 1024;

export type BuildEnv = {
  db: Db;
  files: R2Bucket;
  /** Reads a file shipped with the site (/brand/…, /press/…). */
  readStatic: (path: string) => Promise<Uint8Array | null>;
  siteUrl: string;
  /** Live facts that aren't rows: availability and the press contact. */
  liveFacts: { label: string; value: string }[];
};

const slug = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "file";
const ext = (i: Item) => (i.format === "JPG" ? "jpg" : i.format.toLowerCase());
const plain = (md: string, site: string) => md.replace(/\[([^\]]+)\]\((\/[^)]*)\)/g, (_, t: string, p: string) => `${t} (${site}${p})`).replace(/\[([^\]]+)\]\((https:[^)]*)\)/g, "$1 ($2)");

/** Folder and file name for an item inside the ZIP; names are made unique by the caller. */
export function zipPath(i: Item): string {
  const folder = BRAND_KINDS.includes(i.kind) ? "Logos" : i.kind === "guideline" ? "Brand-Guidelines" : i.kind === "screenshot" ? "Screenshots" : "Videos";
  const size = i.kind !== "video" && i.format !== "SVG" && i.width ? `-${i.width}px` : "";
  return `${folder}/UAEGTM-${slug(i.title)}${size}.${ext(i)}`;
}

/** The text files of the package, from published content only. */
export async function textFiles(env: BuildEnv, included: { path: string; item: Item }[], version: number, at: string): Promise<{ path: string; text: string }[]> {
  const [t, f, p] = await Promise.all([texts(env.db), facts(env.db, "published"), products(env.db, "published")]);
  const out: { path: string; text: string }[] = [];
  const pub = (k: keyof typeof t) => t[k]?.published ?? null;
  for (const [k, name] of [["one_line", "one-line-description"], ["short", "short-description"], ["full", "full-description"]] as const) {
    const v = pub(k);
    if (v) out.push({ path: `Company-Descriptions/${name}.txt`, text: `${v}\n` });
  }
  const factLines = [...f.map((x) => `${x.label}: ${x.value}${x.href ? ` (${x.href.startsWith("/") ? env.siteUrl + x.href : x.href})` : ""}`), ...env.liveFacts.map((x) => `${x.label}: ${x.value}`)];
  if (factLines.length) out.push({ path: "Company-Facts/company-facts.txt", text: `UAEGTM company facts\n\n${factLines.join("\n")}\n` });
  if (p.length) out.push({ path: "Product-Information/product-overview.txt", text: `UAEGTM product overview\n\n${p.map((x) => [x.name.toUpperCase(), x.summary, x.helps, x.href ? `${env.siteUrl}${x.href}` : ""].filter(Boolean).join("\n")).join("\n\n")}\n` });
  out.push({ path: "Brand-Guidelines/UAEGTM-brand-guidelines.txt", text: guidelinesText() });
  const usage = pub("usage");
  const readme = [
    "UAEGTM Press Kit",
    `Version ${version}, generated ${at.slice(0, 10)} (UTC).`,
    "",
    pub("one_line") ?? "",
    "",
    "CONTENTS",
    ...[...new Set([...included.map((x) => x.path), ...out.map((x) => x.path)].map((p) => p.split("/")[0]))].sort().map((d) => `- ${d}/`),
    "",
    "The screenshots are real UAEGTM screens showing synthetic demonstration data, not real people or businesses.",
    "",
    ...(usage ? ["USING THESE FILES", plain(usage, env.siteUrl), ""] : []),
    `More: ${env.siteUrl}/press`,
    "",
  ].join("\n");
  out.push({ path: "README.txt", text: readme });
  return out;
}

/** Collects ZIP output and writes it to R2: one put when small, multipart when large. */
class R2Sink {
  private chunks: Uint8Array[] = [];
  private buffered = 0;
  private upload: R2MultipartUpload | null = null;
  private parts: R2UploadedPart[] = [];
  total = 0;
  constructor(private files: R2Bucket, private key: string) {}
  push(c: Uint8Array) {
    this.chunks.push(c);
    this.buffered += c.length;
    this.total += c.length;
  }
  private take(): Uint8Array {
    const out = new Uint8Array(this.buffered);
    let o = 0;
    for (const c of this.chunks) { out.set(c, o); o += c.length; }
    this.chunks = [];
    this.buffered = 0;
    return out;
  }
  async flush(final = false) {
    if (!final && this.buffered < PART) return;
    if (final && !this.upload) {
      await this.files.put(this.key, this.take(), { httpMetadata: { contentType: "application/zip" } });
      return;
    }
    this.upload ??= await this.files.createMultipartUpload(this.key, { httpMetadata: { contentType: "application/zip" } });
    if (this.buffered) this.parts.push(await this.upload.uploadPart(this.parts.length + 1, this.take()));
    if (final) await this.upload.complete(this.parts);
  }
  async abort() {
    await this.upload?.abort().catch(() => {});
  }
}

/** Builds one package. Never throws: failure is recorded on the row with a reason. */
export async function buildPackage(env: BuildEnv, id: string): Promise<{ status: "ready" | "failed" | "skipped"; error?: string }> {
  const row = await env.db.prepare("SELECT version, status FROM press_packages WHERE id = ?").bind(id).first<{ version: number; status: string }>();
  if (!row || row.status !== "building") return { status: "skipped" };
  const key = `press/packages/${id}.zip`;
  const sink = new R2Sink(env.files, key);
  const failWith = async (error: string) => {
    await sink.abort();
    await env.db.prepare("UPDATE press_packages SET status = 'failed', error = ?, built_at = ? WHERE id = ? AND status = 'building'").bind(error, nowIso(), id).run();
    return { status: "failed" as const, error };
  };
  try {
    const at = nowIso();
    const all = (await items(env.db, { status: "published" })).filter((i) => i.inPackage && i.downloadable && i.source !== "external" && i.kind !== "case_image");
    const seen = new Set<string>();
    const included = all.map((item) => {
      let path = zipPath(item);
      for (let n = 2; seen.has(path); n++) path = zipPath(item).replace(/(\.[a-z0-9]+)$/, `-${n}$1`);
      seen.add(path);
      return { path, item };
    });
    if (!included.length) return failWith("No published, downloadable files are marked for the package.");
    const size = included.reduce((a, x) => a + x.item.bytes, 0);
    if (size > MAX_PACKAGE_BYTES) return failWith(`The selected files add up to more than ${MAX_PACKAGE_BYTES / 1024 / 1024} MB. Leave some videos out of the package.`);
    const extra = await textFiles(env, included, row.version, at);
    const manifest: { path: string; bytes: number }[] = [];
    const state: { error: Error | null } = { error: null };
    const zip = new Zip((err, chunk) => {
      if (err) state.error = err;
      else sink.push(chunk);
    });
    const add = async (path: string, bytes: Uint8Array, deflate: boolean) => {
      const f = deflate ? new ZipDeflate(`${ROOT}/${path}`, { level: 6 }) : new ZipPassThrough(`${ROOT}/${path}`);
      zip.add(f);
      f.push(bytes, true);
      manifest.push({ path, bytes: bytes.length });
      await sink.flush();
    };
    for (const x of included) {
      const bytes = x.item.source === "official" ? await env.readStatic(x.item.staticPath!) : x.item.r2Key ? await env.files.get(x.item.r2Key).then((o) => (o ? o.arrayBuffer().then((b) => new Uint8Array(b)) : null)) : null;
      if (!bytes || bytes.length === 0) return failWith(`"${x.item.title}" (${x.item.format}) couldn't be read, so the package wasn't built. Check the file and try again.`);
      if (bytes.length !== x.item.bytes) return failWith(`"${x.item.title}" (${x.item.format}) doesn't match its recorded size. Replace or rebuild the file, then try again.`);
      await add(x.path, bytes, x.item.format === "SVG");
    }
    for (const t of extra) await add(t.path, new TextEncoder().encode(t.text), true);
    zip.end();
    if (state.error) return failWith("The ZIP couldn't be written.");
    await sink.flush(true);
    const head = await env.files.head(key);
    if (!head || head.size !== sink.total) return failWith("The ZIP didn't save completely.");
    await env.db
      .prepare("UPDATE press_packages SET status = 'ready', r2_key = ?, bytes = ?, files = ?, manifest = ?, built_at = ?, error = NULL WHERE id = ? AND status = 'building'")
      .bind(key, sink.total, manifest.length, JSON.stringify(manifest), nowIso(), id)
      .run();
    return { status: "ready" };
  } catch (e) {
    console.error("press package failed", { id, error: String(e) });
    return failWith("The package couldn't be built. Try again.");
  }
}
