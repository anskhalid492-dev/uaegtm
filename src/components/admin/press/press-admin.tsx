"use client";
// Admin → Marketing → Press & Media Kit (C-144): uploads, details, workflow, ordering, texts, facts, product
// areas, results and ZIP packages. Every change goes through /api/admin/press (validated, version-checked and
// audited on the server); this file only collects input and shows the server's answer.
import { ArrowDown, ArrowUp, Download, Eye, Pencil, RefreshCw, Trash2, Upload } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Button, Choice, ConfirmDialog, Dialog, Field, Input, Notice, Select, StatusBadge, Textarea, cx, type StatusTone } from "@/components/ui";
import type { Kind } from "@/lib/press/files";
import type { Case, Fact, Item, Package, Product, Status, Text, TextKey } from "@/lib/press/service";

export const STATUS_TONE: Record<Status, StatusTone> = { draft: "neutral", pending: "pending", approved: "info", published: "ok", archived: "planned" };
export const STATUS_TEXT: Record<Status, string> = { draft: "Draft", pending: "Pending approval", approved: "Approved", published: "Published", archived: "Archived" };
const STEP: Record<Status, [Status, string][]> = {
  draft: [["pending", "Submit for approval"], ["archived", "Archive"]],
  pending: [["approved", "Approve"], ["draft", "Send back to draft"]],
  approved: [["published", "Publish"], ["draft", "Send back to draft"]],
  published: [["approved", "Unpublish"], ["archived", "Archive"]],
  archived: [["draft", "Restore to draft"]],
};
const CATEGORIES = ["Dashboard", "B2B Intelligence", "Local Business Intelligence", "Opportunity Finder", "Habibi Research Assistant", "Workspace & Teams"];
const kb = (n: number) => (n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
const dur = (s: number | null) => (s === null ? "" : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`);

type Result = { ok: true; data: Record<string, unknown> } | { ok: false; error: string };
export async function pressPost(body: Record<string, unknown>): Promise<Result> {
  try {
    const r = await fetch("/api/admin/press", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    const d = (await r.json().catch(() => ({}))) as Record<string, unknown>;
    return r.ok ? { ok: true, data: d } : { ok: false, error: typeof d.error === "string" ? d.error : "That didn't work. Try again." };
  } catch {
    return { ok: false, error: "Couldn't reach the server. Check your connection and try again." };
  }
}
async function upload(form: FormData): Promise<Result> {
  try {
    const r = await fetch("/api/admin/press/upload", { method: "POST", body: form });
    const d = (await r.json().catch(() => ({}))) as Record<string, unknown>;
    return r.ok ? { ok: true, data: d } : { ok: false, error: typeof d.error === "string" ? d.error : r.status === 413 ? "That file is too large." : "The upload didn't work. Try again." };
  } catch {
    return { ok: false, error: "Couldn't reach the server. Check your connection and try again." };
  }
}

/** Runs one change, shows its error or a short confirmation, and reloads the page's data. */
function useAct() {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ tone: "error" | "success"; text: string } | null>(null);
  const run = async (key: string, fn: () => Promise<Result>, done?: string) => {
    setBusy(key);
    setMsg(null);
    const r = await fn();
    setBusy(null);
    if (!r.ok) {
      setMsg({ tone: "error", text: r.error });
      router.refresh(); // a stale version is fixed by the next click once the page has the newest data
    } else {
      if (done) setMsg({ tone: "success", text: done });
      router.refresh();
    }
    return r.ok;
  };
  return { busy, msg, run, setMsg };
}
function Message({ msg }: { msg: { tone: "error" | "success"; text: string } | null }) {
  return msg ? <div className="mb-4" role={msg.tone === "error" ? "alert" : "status"}><Notice tone={msg.tone}>{msg.text}</Notice></div> : null;
}

export function StatusSteps({ status, busy, onMove }: { status: Status; busy: boolean; onMove: (to: Status) => void }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {STEP[status].map(([to, label]) => (
        <Button key={to} size="sm" variant={to === "published" || to === "approved" && status === "pending" ? "primary" : "secondary"} disabled={busy} onClick={() => onMove(to)}>{label}</Button>
      ))}
    </div>
  );
}

const preview = (i: Item, thumb = false) => `/api/admin/press/files/${i.id}?v=${i.version}${thumb ? "&thumb=1" : ""}`;

// ------------------------------------------------------------------ items

export function ItemManager({ kinds, items, title, accept, hint }: { kinds: Kind[]; items: Item[]; title: string; accept: string; hint: string }) {
  const { busy, msg, run, setMsg } = useAct();
  const [editing, setEditing] = useState<Item | null>(null);
  const [deleting, setDeleting] = useState<Item | null>(null);
  const [confirm, setConfirm] = useState("");
  const [filter, setFilter] = useState<Status | "all">("all");
  const replaceRef = useRef<HTMLInputElement>(null);
  const [replacing, setReplacing] = useState<{ item: Item; thumb: boolean } | null>(null);
  const shown = items.filter((i) => filter === "all" || i.status === filter);
  const isVideo = kinds.includes("video");

  const move = (i: Item, to: Status) => run(`move-${i.id}`, () => pressPost({ op: "item.move", id: i.id, version: i.version, to }), `${i.title}: ${STATUS_TEXT[to].toLowerCase()}.`);
  const reorder = (i: Item, d: -1 | 1) => {
    const same = items.filter((x) => x.kind === i.kind);
    const at = same.findIndex((x) => x.id === i.id);
    const to = at + d;
    if (to < 0 || to >= same.length) return;
    const ids = same.map((x) => x.id);
    [ids[at], ids[to]] = [ids[to], ids[at]];
    void run(`order-${i.id}`, () => pressPost({ op: "item.reorder", kind: i.kind, ids }));
  };
  const flags = (i: Item, f: { downloadable?: boolean; inPackage?: boolean }) => run(`flags-${i.id}`, () => pressPost({ op: "item.flags", id: i.id, version: i.version, ...f }));

  return (
    <section aria-labelledby={`${kinds[0]}-list`}>
      <Message msg={msg} />
      <AddItem kinds={kinds} accept={accept} hint={hint} onDone={(ok, text) => setMsg({ tone: ok ? "success" : "error", text })} />
      <div className="mb-3 mt-8 flex flex-wrap items-end justify-between gap-3">
        <h2 id={`${kinds[0]}-list`} className="text-base font-semibold">{title} ({items.length})</h2>
        <Field label="Show" className="w-48">
          <Select value={filter} onChange={(e) => setFilter(e.target.value as Status | "all")}>
            <option value="all">All statuses</option>
            {(Object.keys(STATUS_TEXT) as Status[]).map((s) => <option key={s} value={s}>{STATUS_TEXT[s]}</option>)}
          </Select>
        </Field>
      </div>
      {shown.length === 0 ? (
        <p className="rounded border border-dashed border-line px-4 py-8 text-center text-sm text-muted">{items.length ? "Nothing with this status." : "Nothing here yet. Upload the first file above."}</p>
      ) : (
        <ul className="divide-y divide-line rounded border border-line bg-white">
          {shown.map((i) => (
            <li key={i.id} className="grid gap-4 p-4 md:grid-cols-[160px_1fr_auto]">
              <a href={preview(i)} target="_blank" rel="noopener" className={cx("flex aspect-[16/10] items-center justify-center overflow-hidden rounded border border-line", i.background === "dark" ? "bg-[#244B3B]" : "bg-surface")} aria-label={`Preview ${i.title} (opens in a new tab)`}>
                {i.kind === "video" ? (
                  i.thumbKey ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={preview(i, true)} alt="" className="size-full object-cover" />
                  ) : <span className="px-2 text-center text-xs text-muted">{i.source === "external" ? `${i.format} link` : "No thumbnail yet"}</span>
                ) : i.format === "PDF" ? (
                  <span className="text-xs font-semibold text-muted">PDF</span>
                ) : (
                  // Admin preview through the permission-checked route (drafts included).
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={preview(i)} alt="" className="max-h-full max-w-full object-contain" />
                )}
              </a>
              <div className="min-w-0 space-y-1.5 text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-semibold">{i.title}</h3>
                  <StatusBadge tone={STATUS_TONE[i.status]}>{STATUS_TEXT[i.status]}</StatusBadge>
                  {i.source === "official" && <StatusBadge tone="info">Official file</StatusBadge>}
                </div>
                <p className="text-xs text-muted">
                  {[i.kind === "screenshot" ? i.category || "No category" : i.kind, i.format, i.width && i.height ? `${i.width} × ${i.height}` : "", i.bytes ? kb(i.bytes) : "", dur(i.durationSeconds), i.background !== "any" ? `${i.background} backgrounds` : ""].filter(Boolean).join(", ")}
                </p>
                {i.alt && <p className="text-xs text-muted">Alt text: {i.alt}</p>}
                <p className="text-xs text-muted">{i.downloads} downloads. Updated by {i.updatedBy}.</p>
                <div className="flex flex-wrap gap-4 pt-1">
                  <Choice label="Downloadable" checked={i.downloadable} disabled={busy !== null || i.source === "external"} onChange={(e) => void flags(i, { downloadable: e.target.checked })} />
                  <Choice label="In the ZIP package" checked={i.inPackage} disabled={busy !== null || i.source === "external"} onChange={(e) => void flags(i, { inPackage: e.target.checked })} />
                </div>
              </div>
              <div className="flex flex-col items-start gap-2 md:items-end">
                <StatusSteps status={i.status} busy={busy !== null} onMove={(to) => void move(i, to)} />
                <div className="flex flex-wrap gap-1.5">
                  <Button size="sm" variant="quiet" onClick={() => setEditing(i)} aria-label={`Edit ${i.title}`}><Pencil size={14} aria-hidden />Edit</Button>
                  {i.source === "upload" && <Button size="sm" variant="quiet" onClick={() => { setReplacing({ item: i, thumb: false }); replaceRef.current?.click(); }} aria-label={`Replace the file of ${i.title}`}><RefreshCw size={14} aria-hidden />Replace</Button>}
                  {i.kind === "video" && <Button size="sm" variant="quiet" onClick={() => { setReplacing({ item: i, thumb: true }); replaceRef.current?.click(); }} aria-label={`Upload a thumbnail for ${i.title}`}><Upload size={14} aria-hidden />Thumbnail</Button>}
                  <Button size="sm" variant="quiet" onClick={() => reorder(i, -1)} aria-label={`Move ${i.title} up`} disabled={busy !== null}><ArrowUp size={14} aria-hidden /></Button>
                  <Button size="sm" variant="quiet" onClick={() => reorder(i, 1)} aria-label={`Move ${i.title} down`} disabled={busy !== null}><ArrowDown size={14} aria-hidden /></Button>
                  {i.source !== "official" && <Button size="sm" variant="quiet" onClick={() => { setConfirm(""); setDeleting(i); }} aria-label={`Delete ${i.title}`}><Trash2 size={14} aria-hidden /></Button>}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
      <input
        ref={replaceRef}
        type="file"
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        accept={replacing?.thumb ? "image/png,image/jpeg,image/webp" : accept}
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (!f || !replacing) return;
          const form = new FormData();
          form.set("file", f);
          form.set("replace", replacing.item.id);
          form.set("version", String(replacing.item.version));
          if (replacing.thumb) form.set("thumb", "1");
          void run(`replace-${replacing.item.id}`, () => upload(form), replacing.thumb ? "Thumbnail uploaded. The video is back in draft." : "File replaced. It's back in draft until it's published again.");
        }}
      />
      {editing && <EditItem item={editing} isVideo={isVideo} onClose={() => setEditing(null)} onSaved={(t) => { setEditing(null); setMsg({ tone: "success", text: t }); }} />}
      <ConfirmDialog
        open={!!deleting}
        title={`Delete ${deleting?.title ?? ""}?`}
        confirmLabel="Delete file"
        busy={busy !== null}
        confirmDisabled={confirm !== deleting?.title}
        onCancel={() => setDeleting(null)}
        onConfirm={async () => {
          const d = deleting!;
          if (await run(`del-${d.id}`, () => pressPost({ op: "item.delete", id: d.id, confirm }), `${d.title} deleted.`)) setDeleting(null);
        }}
      >
        <p className="text-sm">The file is removed from storage and can&apos;t be recovered. Published packages that already contain it keep their copy.</p>
        <Field label={`Type “${deleting?.title ?? ""}” to confirm`} className="mt-3"><Input value={confirm} onChange={(e) => setConfirm(e.target.value)} /></Field>
      </ConfirmDialog>
    </section>
  );
}

function MetaFields({ kind, v, set }: { kind: Kind; v: Record<string, string>; set: (k: string, val: string) => void }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <Field label="Name" className="sm:col-span-2"><Input value={v.title ?? ""} maxLength={120} onChange={(e) => set("title", e.target.value)} /></Field>
      {kind === "screenshot" && (
        <Field label="Category">
          <Select value={v.category ?? ""} onChange={(e) => set("category", e.target.value)}>
            <option value="">Choose a category</option>
            {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
          </Select>
        </Field>
      )}
      {["logo", "symbol", "icon"].includes(kind) && (
        <Field label="Background">
          <Select value={v.background ?? "any"} onChange={(e) => set("background", e.target.value)}>
            <option value="light">For light backgrounds</option>
            <option value="dark">For dark backgrounds</option>
            <option value="any">Any background</option>
          </Select>
        </Field>
      )}
      {kind === "video" && <Field label="Duration" hint="minutes:seconds, for example 2:45" optional><Input value={v.duration ?? ""} onChange={(e) => set("duration", e.target.value)} /></Field>}
      <Field label="Description" className="sm:col-span-2" optional={kind !== "video"}><Textarea value={v.description ?? ""} maxLength={600} onChange={(e) => set("description", e.target.value)} /></Field>
      {kind !== "video" && kind !== "guideline" && <Field label="Alt text" hint="What the image shows, for people using screen readers." className="sm:col-span-2"><Input value={v.alt ?? ""} maxLength={300} onChange={(e) => set("alt", e.target.value)} /></Field>}
      {kind === "screenshot" && <Field label="Caption" optional className="sm:col-span-2"><Input value={v.caption ?? ""} maxLength={300} onChange={(e) => set("caption", e.target.value)} /></Field>}
    </div>
  );
}

function AddItem({ kinds, accept, hint, onDone }: { kinds: Kind[]; accept: string; hint: string; onDone: (ok: boolean, text: string) => void }) {
  const router = useRouter();
  const [kind, setKind] = useState<Kind>(kinds[0]);
  const [file, setFile] = useState<File | null>(null);
  const [mode, setMode] = useState<"file" | "link">("file");
  const [url, setUrl] = useState("");
  const [v, setV] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const isVideo = kind === "video";
  const set = (k: string, val: string) => setV((o) => ({ ...o, [k]: val }));
  const pick = (f: File | null) => {
    setFile(f);
    if (f && !v.title) set("title", f.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " "));
    if (f && isVideo) {
      // Prefill the duration from the browser's own reading of the file; the admin can change it.
      const el = document.createElement("video");
      el.preload = "metadata";
      el.onloadedmetadata = () => { if (Number.isFinite(el.duration)) set("duration", dur(Math.round(el.duration))); URL.revokeObjectURL(el.src); };
      el.src = URL.createObjectURL(f);
    }
  };
  const submit = async () => {
    setBusy(true);
    let r: Result;
    if (isVideo && mode === "link") r = await pressPost({ op: "video.link", url, meta: v });
    else {
      if (!file) { setBusy(false); return onDone(false, "Choose a file first."); }
      const form = new FormData();
      form.set("file", file);
      form.set("kind", kind);
      form.set("meta", JSON.stringify(v));
      r = await upload(form);
    }
    setBusy(false);
    if (!r.ok) return onDone(false, r.error);
    setFile(null); setUrl(""); setV({});
    onDone(true, "Added as a draft. Submit it for approval when it's ready.");
    router.refresh();
  };
  return (
    <form className="space-y-4 rounded border border-line bg-white p-4" onSubmit={(e) => { e.preventDefault(); void submit(); }}>
      <h2 className="text-base font-semibold">Add {kinds.length > 1 ? "a file" : isVideo ? "a video" : kind === "screenshot" ? "a screenshot" : "a file"}</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        {kinds.length > 1 && (
          <Field label="Type">
            <Select value={kind} onChange={(e) => setKind(e.target.value as Kind)}>
              {kinds.map((k) => <option key={k} value={k}>{{ logo: "Logo", symbol: "Symbol", icon: "Icon", guideline: "Brand guidelines file", screenshot: "Screenshot", video: "Video", case_image: "Result image" }[k]}</option>)}
            </Select>
          </Field>
        )}
        {isVideo && (
          <Field label="Source">
            <Select value={mode} onChange={(e) => setMode(e.target.value as "file" | "link")}>
              <option value="file">Upload a video file</option>
              <option value="link">Link a YouTube or Vimeo video</option>
            </Select>
          </Field>
        )}
        {isVideo && mode === "link" ? (
          <Field label="Video address" className="sm:col-span-2"><Input type="url" value={url} placeholder="https://www.youtube.com/watch?v=…" onChange={(e) => setUrl(e.target.value)} /></Field>
        ) : (
          <Field label="File" hint={hint} className="sm:col-span-2"><Input type="file" accept={accept} onChange={(e) => pick(e.target.files?.[0] ?? null)} className="py-1.5" /></Field>
        )}
      </div>
      <MetaFields kind={kind} v={v} set={set} />
      <Button type="submit" variant="primary" busy={busy}><Upload size={15} aria-hidden />{isVideo && mode === "link" ? "Add video link" : "Upload as draft"}</Button>
    </form>
  );
}

function EditItem({ item, isVideo, onClose, onSaved }: { item: Item; isVideo: boolean; onClose: () => void; onSaved: (t: string) => void }) {
  const router = useRouter();
  const [v, setV] = useState<Record<string, string>>({ title: item.title, description: item.description, caption: item.caption, alt: item.alt, category: item.category, background: item.background, duration: dur(item.durationSeconds) });
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    const r = await pressPost({ op: "item.update", id: item.id, version: item.version, meta: v });
    setBusy(false);
    if (!r.ok) return setErr(r.error);
    router.refresh();
    onSaved(item.status === "draft" ? "Saved." : "Saved. It's back in draft until it's published again.");
  };
  return (
    <Dialog open title={`Edit ${item.title}`} size="md" onClose={onClose} footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button variant="primary" busy={busy} onClick={() => void save()}>Save changes</Button></>}>
      {item.status !== "draft" && <div className="mb-3"><Notice tone="warn">Saving takes this {isVideo ? "video" : "file"} off the public page until it&apos;s approved and published again.</Notice></div>}
      {err && <div className="mb-3" role="alert"><Notice tone="error">{err}</Notice></div>}
      <MetaFields kind={item.kind} v={v} set={(k, val) => setV((o) => ({ ...o, [k]: val }))} />
    </Dialog>
  );
}

// ------------------------------------------------------------------ texts

const TEXT_LABEL: Record<TextKey, string> = { one_line: "One-line description", short: "Short description", full: "Full description", usage: "Asset usage guidelines" };
export function TextEditor({ k, text, limit }: { k: TextKey; text: Text | null; limit: number }) {
  const { busy, msg, run } = useAct();
  const [body, setBody] = useState(text?.draft ?? text?.published ?? "");
  const changed = body.trim() !== (text?.draft ?? text?.published ?? "").trim();
  const version = text?.version ?? 0;
  const step = (to: string, done: string) => run(`t-${to}`, () => pressPost({ op: "text.move", key: k, version, to }), done);
  return (
    <section aria-labelledby={`text-${k}`} className="rounded border border-line bg-white p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 id={`text-${k}`} className="text-base font-semibold">{TEXT_LABEL[k]}</h2>
        <div className="flex flex-wrap gap-1.5">
          {text?.published ? <StatusBadge tone="ok">Published version live</StatusBadge> : <StatusBadge tone="neutral">Not published</StatusBadge>}
          {text?.draftStatus && <StatusBadge tone={STATUS_TONE[text.draftStatus]}>Draft: {STATUS_TEXT[text.draftStatus]}</StatusBadge>}
        </div>
      </div>
      <Message msg={msg} />
      <Field label={text?.draft ? "Draft" : "Text"} hint={`${body.length} of ${limit} characters.${k === "usage" ? " Links: [text](/path)." : ""}`}>
        <Textarea rows={k === "one_line" ? 2 : k === "short" ? 5 : 10} value={body} maxLength={limit} onChange={(e) => setBody(e.target.value)} />
      </Field>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Button variant={changed ? "primary" : "secondary"} disabled={!changed || busy !== null} busy={busy === "save"} onClick={() => void run("save", () => pressPost({ op: "text.save", key: k, version, body }), "Draft saved. The published version stays live until this draft is published.")}>Save draft</Button>
        {text?.draftStatus === "draft" && !changed && <Button disabled={busy !== null} onClick={() => void step("pending", "Submitted for approval.")}>Submit for approval</Button>}
        {text?.draftStatus === "pending" && <><Button variant="primary" disabled={busy !== null} onClick={() => void step("approved", "Approved.")}>Approve</Button><Button disabled={busy !== null} onClick={() => void step("draft", "Sent back to draft.")}>Send back to draft</Button></>}
        {text?.draftStatus === "approved" && <Button variant="primary" disabled={busy !== null} onClick={() => void step("publish", "Published.")}>Publish</Button>}
        {text?.draft && text.published && <Button variant="quiet" disabled={busy !== null} onClick={() => { setBody(text.published!); void step("discard", "Draft discarded. The published version is unchanged."); }}>Discard draft</Button>}
      </div>
      {text?.draft && text.published && (
        <details className="mt-4 text-sm">
          <summary className="cursor-pointer font-medium">Published version</summary>
          <p className="mt-2 whitespace-pre-wrap text-muted">{text.published}</p>
        </details>
      )}
    </section>
  );
}

// ------------------------------------------------------------------ facts, product areas, results

type RowKind = "fact" | "product" | "case";
type AnyRow = (Fact | Product | Case) & { id: string; status: Status; version: number };
const ROW_TITLE: Record<RowKind, (r: AnyRow) => string> = { fact: (r) => (r as Fact).label, product: (r) => (r as Product).name, case: (r) => (r as Case).title };

export function RowManager({ kind, rows, screenshots = [], images = [], title, addLabel }: { kind: RowKind; rows: AnyRow[]; screenshots?: Item[]; images?: Item[]; title: string; addLabel: string }) {
  const { busy, msg, run, setMsg } = useAct();
  const [editing, setEditing] = useState<AnyRow | "new" | null>(null);
  const [deleting, setDeleting] = useState<AnyRow | null>(null);
  const order = (r: AnyRow, d: -1 | 1) => {
    const ids = rows.map((x) => x.id);
    const at = ids.indexOf(r.id), to = at + d;
    if (to < 0 || to >= ids.length) return;
    [ids[at], ids[to]] = [ids[to], ids[at]];
    void run(`o-${r.id}`, () => pressPost({ op: "row.reorder", table: kind, ids }));
  };
  return (
    <section aria-labelledby={`${kind}-rows`}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 id={`${kind}-rows`} className="text-base font-semibold">{title} ({rows.length})</h2>
        <Button variant="primary" onClick={() => setEditing("new")}>{addLabel}</Button>
      </div>
      <Message msg={msg} />
      {rows.length === 0 ? (
        <p className="rounded border border-dashed border-line px-4 py-8 text-center text-sm text-muted">Nothing here yet. Unpublished entries never appear on the public page.</p>
      ) : (
        <ul className="divide-y divide-line rounded border border-line bg-white">
          {rows.map((r) => (
            <li key={r.id} className="flex flex-wrap items-start justify-between gap-3 p-4 text-sm">
              <div className="min-w-0 max-w-[40rem] space-y-1">
                <div className="flex flex-wrap items-center gap-2"><h3 className="font-semibold">{ROW_TITLE[kind](r)}</h3><StatusBadge tone={STATUS_TONE[r.status]}>{STATUS_TEXT[r.status]}</StatusBadge></div>
                <p className="text-muted">{kind === "fact" ? (r as Fact).value : kind === "product" ? (r as Product).summary : [(r as Case).metric, (r as Case).period, (r as Case).source && `Source: ${(r as Case).source}`].filter(Boolean).join(". ") || (r as Case).description}</p>
                <p className="text-xs text-muted">Updated by {r.updatedBy}.</p>
              </div>
              <div className="flex flex-col items-start gap-2 md:items-end">
                <StatusSteps status={r.status} busy={busy !== null} onMove={(to) => void run(`m-${r.id}`, () => pressPost({ op: "row.move", table: kind, id: r.id, version: r.version, to }), `${ROW_TITLE[kind](r)}: ${STATUS_TEXT[to].toLowerCase()}.`)} />
                <div className="flex gap-1.5">
                  <Button size="sm" variant="quiet" onClick={() => setEditing(r)} aria-label={`Edit ${ROW_TITLE[kind](r)}`}><Pencil size={14} aria-hidden />Edit</Button>
                  <Button size="sm" variant="quiet" onClick={() => order(r, -1)} aria-label={`Move ${ROW_TITLE[kind](r)} up`}><ArrowUp size={14} aria-hidden /></Button>
                  <Button size="sm" variant="quiet" onClick={() => order(r, 1)} aria-label={`Move ${ROW_TITLE[kind](r)} down`}><ArrowDown size={14} aria-hidden /></Button>
                  <Button size="sm" variant="quiet" onClick={() => setDeleting(r)} aria-label={`Delete ${ROW_TITLE[kind](r)}`}><Trash2 size={14} aria-hidden /></Button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
      {editing && <RowDialog kind={kind} row={editing === "new" ? null : editing} screenshots={screenshots} images={images} onClose={() => setEditing(null)} onSaved={(t) => { setEditing(null); setMsg({ tone: "success", text: t }); }} />}
      <ConfirmDialog open={!!deleting} title={`Delete ${deleting ? ROW_TITLE[kind](deleting) : ""}?`} confirmLabel="Delete" busy={busy !== null} onCancel={() => setDeleting(null)} onConfirm={async () => { if (await run("del", () => pressPost({ op: "row.delete", table: kind, id: deleting!.id }), "Deleted.")) setDeleting(null); }}>
        <p className="text-sm">This can&apos;t be undone. Published entries must be unpublished first.</p>
      </ConfirmDialog>
    </section>
  );
}

function RowDialog({ kind, row, screenshots, images, onClose, onSaved }: { kind: RowKind; row: AnyRow | null; screenshots: Item[]; images: Item[]; onClose: () => void; onSaved: (t: string) => void }) {
  const router = useRouter();
  const init = (row ?? {}) as Record<string, unknown>;
  const [v, setV] = useState<Record<string, string>>(() => Object.fromEntries(Object.entries(init).map(([k, x]) => [k, x === null || x === undefined ? "" : String(x)])));
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (k: string) => (e: { target: { value: string } }) => setV((o) => ({ ...o, [k]: e.target.value }));
  const save = async () => {
    setBusy(true);
    const r = await pressPost({ op: "row.save", table: kind, id: row?.id ?? "", version: row?.version ?? 0, row: v });
    setBusy(false);
    if (!r.ok) return setErr(r.error);
    router.refresh();
    onSaved(!row ? "Added as a draft." : row.status === "draft" ? "Saved." : "Saved. It's back in draft until it's published again.");
  };
  const f = (label: string, k: string, o: { area?: boolean; hint?: string; optional?: boolean; max?: number } = {}): ReactNode => (
    <Field label={label} hint={o.hint} optional={o.optional} className={o.area ? "sm:col-span-2" : undefined}>
      {o.area ? <Textarea rows={4} value={v[k] ?? ""} maxLength={o.max} onChange={set(k)} /> : <Input value={v[k] ?? ""} maxLength={o.max} onChange={set(k)} />}
    </Field>
  );
  return (
    <Dialog open size="md" title={row ? `Edit ${ROW_TITLE[kind](row)}` : kind === "fact" ? "Add a fact" : kind === "product" ? "Add a product area" : "Add a result"} onClose={onClose} footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button variant="primary" busy={busy} onClick={() => void save()}>{row ? "Save changes" : "Add as draft"}</Button></>}>
      {row && row.status !== "draft" && <div className="mb-3"><Notice tone="warn">Saving takes this off the public page until it&apos;s approved and published again.</Notice></div>}
      {err && <div className="mb-3" role="alert"><Notice tone="error">{err}</Notice></div>}
      {kind === "case" && <div className="mb-3"><Notice tone="info">Publish only results you can evidence. A result needs a description and its source; a metric needs its measurement period.</Notice></div>}
      <div className="grid gap-3 sm:grid-cols-2">
        {kind === "fact" && <>
          <Field label="Type"><Select value={v.kind || "fact"} onChange={set("kind")}><option value="fact">Fact</option><option value="social">Official social profile</option></Select></Field>
          {f("Label", "label", { max: 60 })}
          {f("Value", "value", { area: true, max: 300 })}
          {f("Link", "href", { optional: v.kind !== "social", hint: "https:// address, or a page on this site starting with /" })}
        </>}
        {kind === "product" && <>
          {f("Name", "name", { max: 80 })}
          {f("Page on this site", "href", { optional: true, hint: "Starts with /" })}
          {f("Description", "summary", { area: true, max: 400 })}
          {f("What it helps customers do", "helps", { area: true, optional: true, max: 400 })}
          <Field label="Screenshot" optional className="sm:col-span-2"><Select value={v.screenshotId ?? ""} onChange={set("screenshotId")}><option value="">None</option>{screenshots.map((s) => <option key={s.id} value={s.id}>{s.title}{s.status !== "published" ? ` (${STATUS_TEXT[s.status].toLowerCase()}, hidden until published)` : ""}</option>)}</Select></Field>
        </>}
        {kind === "case" && <>
          {f("Title", "title", { max: 120 })}
          {f("Customer or organisation", "organisation", { optional: true, hint: "Only with their approval.", max: 120 })}
          {f("Description", "description", { area: true, max: 1200 })}
          {f("Metric", "metric", { optional: true, max: 120 })}
          {f("Measurement period", "period", { optional: true, max: 120 })}
          {f("Source", "source", { hint: "Where the evidence is, for example the customer's CRM report.", max: 300 })}
          <Field label="Who measured it"><Select value={v.attribution || "company"} onChange={set("attribution")}><option value="company">Measured by UAEGTM</option><option value="customer">Reported by the customer</option></Select></Field>
          {f("Supporting link", "link", { optional: true })}
          <Field label="Image" optional hint="Upload result images on this page first."><Select value={v.imageId ?? ""} onChange={set("imageId")}><option value="">None</option>{images.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}</Select></Field>
        </>}
      </div>
    </Dialog>
  );
}

// ------------------------------------------------------------------ packages

export function PackageManager({ packages, included }: { packages: Package[]; included: { title: string; format: string; bytes: number }[] }) {
  const { busy, msg, run } = useAct();
  const router = useRouter();
  const building = packages.find((p) => p.status === "building");
  useEffect(() => {
    if (!building) return;
    const t = setInterval(() => router.refresh(), 3000);
    return () => clearInterval(t);
  }, [building, router]);
  const total = included.reduce((a, x) => a + x.bytes, 0);
  return (
    <div className="space-y-6">
      <Message msg={msg} />
      <section aria-labelledby="pkg-next" className="rounded border border-line bg-white p-4">
        <h2 id="pkg-next" className="text-base font-semibold">Next package</h2>
        <p className="mt-1 text-sm text-muted">Built from published, downloadable files marked “In the ZIP package”, plus the published descriptions, facts, product areas, brand guidelines and a README. Drafts and unapproved content are never included.</p>
        <p className="mt-3 text-sm">{included.length} files, about {kb(total)} before compression.</p>
        <details className="mt-2 text-sm"><summary className="cursor-pointer font-medium">Files that will be included</summary><ul className="mt-2 columns-1 text-muted sm:columns-2">{included.map((x, i) => <li key={i}>{x.title} ({x.format})</li>)}</ul></details>
        <div className="mt-4 flex items-center gap-3">
          <Button variant="primary" busy={busy === "build" || !!building} disabled={!!building || included.length === 0} onClick={() => void run("build", () => pressPost({ op: "package.start" }), "Building. This page updates when it's done.")}>{building ? "Building…" : "Build new package"}</Button>
          {building && <span role="status" className="text-sm text-muted">Version {building.version} is being built.</span>}
        </div>
      </section>
      <section aria-labelledby="pkg-hist">
        <h2 id="pkg-hist" className="mb-2 text-base font-semibold">Packages</h2>
        {packages.length === 0 ? <p className="text-sm text-muted">No packages built yet. The public page shows the download button once one is published.</p> : (
          <ul className="divide-y divide-line rounded border border-line bg-white text-sm">
            {packages.map((p) => (
              <li key={p.id} className="flex flex-wrap items-start justify-between gap-3 p-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2"><h3 className="font-semibold">Version {p.version}</h3><StatusBadge tone={p.status === "published" ? "ok" : p.status === "failed" ? "error" : p.status === "building" ? "pending" : p.status === "ready" ? "info" : "planned"}>{{ building: "Building", ready: "Ready to publish", published: "Published", failed: "Failed", superseded: "Replaced" }[p.status]}</StatusBadge></div>
                  <p className="text-xs text-muted">{[p.files !== null ? `${p.files} files` : "", p.bytes ? kb(p.bytes) : "", `started ${p.createdAt.slice(0, 16).replace("T", " ")} UTC by ${p.createdBy}`, p.publishedAt ? `published ${p.publishedAt.slice(0, 10)} by ${p.publishedBy}` : "", `${p.downloads} downloads`].filter(Boolean).join(", ")}</p>
                  {p.error && <p className="text-xs font-medium text-danger">{p.error}</p>}
                  {p.manifest.length > 0 && <details><summary className="cursor-pointer text-xs font-medium">Contents</summary><ul className="mt-1 font-mono text-xs text-muted">{p.manifest.map((m) => <li key={m.path}>{m.path} ({kb(m.bytes)})</li>)}</ul></details>}
                </div>
                <div className="flex gap-1.5">
                  {(p.status === "ready" || p.status === "superseded") && <Button size="sm" variant={p.status === "ready" ? "primary" : "secondary"} disabled={busy !== null} onClick={() => void run(`pub-${p.id}`, () => pressPost({ op: "package.publish", id: p.id }), `Version ${p.version} is now the public download.`)}>{p.status === "ready" ? "Publish" : "Publish again"}</Button>}
                  {p.r2Key && <a href={`/api/admin/press/packages/${p.id}`} className="inline-flex h-8 items-center gap-1.5 rounded px-2.5 text-sm font-medium text-ink hover:bg-surface"><Download size={14} aria-hidden />Download<span className="sr-only"> version {p.version}</span></a>}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

export function PreviewLink() {
  return <a href="/press" target="_blank" rel="noopener" className="inline-flex h-9 items-center gap-1.5 rounded border border-line-strong bg-white px-3 text-sm font-medium hover:border-muted"><Eye size={15} aria-hidden />View public page<span className="sr-only"> (opens in a new tab)</span></a>;
}
