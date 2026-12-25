"use client";
// Admin → Help Center article editor: every field, a formatting toolbar over the article text, a preview drawn
// by the same renderer as the public page, status actions, revisions (compare and restore), duplicate and delete.
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { ArticleBody } from "@/components/help/article-body";
import { Button, Choice, ConfirmDialog, Field, Input, Notice, Select, StatusBadge, Textarea, cx, useToast, type StatusTone } from "@/components/ui";
import { fill, parse, placeholders, slugify, textOf, wordCount } from "@/lib/help/markdown";
import { helpPost } from "./post";

export type EditorArticle = {
  id: string | null; title: string; slug: string; categoryId: string; description: string; body: string; author: string; featuredImage: string | null;
  featured: boolean; gettingStarted: boolean; tags: string[]; related: string[]; seoTitle: string | null; metaDescription: string | null; canonical: string | null;
  status: string; createdAt: string | null; updatedAt: string | null; publishedAt: string | null; scheduledAt: string | null;
};
export type EditorRevision = { id: string; title: string; description: string; body: string; changedBy: string; note: string | null; createdAt: string };
type Media = { id: string; alt: string };

const STATUS_TONE: Record<string, StatusTone> = { published: "ok", scheduled: "info", draft: "neutral", unpublished: "warn", archived: "neutral" };
const uae = (iso: string | null) => (iso ? new Date(iso).toLocaleString("en-GB", { timeZone: "Asia/Dubai", dateStyle: "medium", timeStyle: "short" }) + " UAE" : "—");

/** Line diff (LCS) for comparing two revisions of an article. */
function diff(a: string, b: string) {
  const x = a.split("\n"), y = b.split("\n");
  const n = x.length, m = y.length;
  const t = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) t[i][j] = x[i] === y[j] ? t[i + 1][j + 1] + 1 : Math.max(t[i + 1][j], t[i][j + 1]);
  const out: { k: "same" | "del" | "add"; v: string }[] = [];
  let i = 0, j = 0;
  while (i < n && j < m) {
    if (x[i] === y[j]) { out.push({ k: "same", v: x[i] }); i++; j++; }
    else if (t[i + 1][j] >= t[i][j + 1]) out.push({ k: "del", v: x[i++] });
    else out.push({ k: "add", v: y[j++] });
  }
  while (i < n) out.push({ k: "del", v: x[i++] });
  while (j < m) out.push({ k: "add", v: y[j++] });
  return out;
}

export function ArticleEditor({ initial, categories, values, revisions, media: initialMedia, slugs }: { initial: EditorArticle; categories: { id: string; title: string }[]; values: Record<string, string>; revisions: EditorRevision[]; media: Media[]; slugs: string[] }) {
  const router = useRouter();
  const { toast } = useToast();
  const [a, setA] = useState(initial);
  const [slugTouched, setSlugTouched] = useState(!!initial.id);
  const [tab, setTab] = useState<"write" | "preview">("write");
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [note, setNote] = useState("");
  const [when, setWhen] = useState("");
  const [del, setDel] = useState(false);
  const [confirmSlug, setConfirmSlug] = useState("");
  const [media, setMedia] = useState(initialMedia);
  const [cmp, setCmp] = useState<[string, string] | null>(null);
  const set = <K extends keyof EditorArticle>(k: K, v: EditorArticle[K]) => setA((p) => ({ ...p, [k]: v }));

  const filled = useMemo(() => fill(a.body, values), [a.body, values]);
  const blocks = useMemo(() => parse(filled), [filled]);
  const words = wordCount(textOf(blocks));
  const missing = placeholders(a.body).filter((p) => !p.fallback && values[p.key] === undefined).map((p) => p.key);
  const dirty = JSON.stringify(a) !== JSON.stringify(initial);

  // Toolbar: wraps the selection or inserts a block on its own lines.
  const edit = (fn: (sel: string) => { text: string; block?: boolean }) => {
    const el = document.getElementById("help-body") as HTMLTextAreaElement | null;
    if (!el) return;
    const s = el.selectionStart, e = el.selectionEnd;
    const r = fn(a.body.slice(s, e));
    const before = a.body.slice(0, s), after = a.body.slice(e);
    const text = r.block ? `${before && !before.endsWith("\n\n") ? (before.endsWith("\n") ? "\n" : "\n\n") : ""}${r.text}\n\n` : r.text;
    set("body", before + text + after);
    requestAnimationFrame(() => { el.focus(); el.selectionStart = el.selectionEnd = s + text.length; });
  };
  const lines = (sel: string, prefix: (i: number) => string, fallback: string) => (sel || fallback).split("\n").map((l, i) => `${prefix(i)}${l.replace(/^([-*]|\d+\.)\s+/, "")}`).join("\n");
  const TOOLS = ["H2", "H3", "Bold", "Italic", "Bullets", "Numbers", "Table", "Link", "Code", "Note", "Tip", "Warning", "Steps", "Image"] as const;
  function tool(k: (typeof TOOLS)[number]) {
    switch (k) {
      case "H2": return (() => edit((s) => ({ text: `## ${s || "Section heading"}`, block: true })))();
      case "H3": return (() => edit((s) => ({ text: `### ${s || "Subheading"}`, block: true })))();
      case "Bold": return (() => edit((s) => ({ text: `**${s || "bold text"}**` })))();
      case "Italic": return (() => edit((s) => ({ text: `*${s || "italic text"}*` })))();
      case "Bullets": return (() => edit((s) => ({ text: lines(s, () => "- ", "First point\nSecond point"), block: true })))();
      case "Numbers": return (() => edit((s) => ({ text: lines(s, (i) => `${i + 1}. `, "First step\nSecond step"), block: true })))();
      case "Table": return (() => edit(() => ({ text: "| Column | Column |\n|---|---|\n| Value | Value |", block: true })))();
      case "Link": return (() => edit((s) => ({ text: `[${s || "link text"}](/help/articles/slug)` })))();
      case "Code": return (() => edit((s) => (s.includes("\n") ? { text: "```\n" + s + "\n```", block: true } : { text: `\`${s || "code"}\`` })))();
      case "Note": return (() => edit((s) => ({ text: `> [!NOTE] ${s || "Something worth knowing."}`, block: true })))();
      case "Tip": return (() => edit((s) => ({ text: `> [!TIP] ${s || "A helpful shortcut."}`, block: true })))();
      case "Warning": return (() => edit((s) => ({ text: `> [!WARNING] ${s || "Something to be careful about."}`, block: true })))();
      case "Steps": return (() => edit(() => ({ text: ":::steps\n1. First step: what to do.\n2. Second step: what happens next.\n:::", block: true })))();
      case "Image": return (() => (document.getElementById("help-image") as HTMLInputElement | null)?.click())();
    }
  }

  const call = async (label: string, payload: Record<string, unknown>, ok?: string) => {
    setBusy(label);
    setMsg(null);
    const r = await helpPost(payload);
    setBusy(null);
    // Success goes to a toast: a refresh can remount the editor (new updatedAt) and would drop inline state.
    if (!r.ok) setMsg({ tone: "error", text: r.error });
    else if (ok) toast({ title: ok });
    return r;
  };
  const payload = () => ({ ...a, tags: a.tags, related: a.related });
  const save = async (andThen?: () => Promise<void>) => {
    const r = await call("save", { op: "save", id: a.id, article: payload(), note: note || null }, andThen ? undefined : "Saved.");
    if (!r.ok) return;
    setNote("");
    const id = (r.data.id as string) ?? a.id;
    if (!a.id) { router.push(`/admin/help/articles/${id}`); return; }
    if (andThen) await andThen();
    router.refresh();
  };
  const status = async (s: string, extra: Record<string, unknown> = {}, ok = "Status changed.") => {
    await save(async () => {
      const r = await call(s, { op: s === "draft" ? "draft" : "status", id: a.id, status: s, ...extra }, ok);
      if (r.ok) router.refresh();
    });
  };
  const upload = async (f: File) => {
    const form = new FormData();
    form.set("file", f);
    form.set("alt", f.name.replace(/\.[a-z0-9]+$/i, "").replace(/[-_]+/g, " "));
    setBusy("image");
    const res = await fetch("/api/admin/help/media", { method: "POST", body: form });
    const d = (await res.json().catch(() => ({}))) as { id?: string; src?: string; error?: string };
    setBusy(null);
    if (!res.ok || !d.src || !d.id) { setMsg({ tone: "error", text: d.error ?? "The upload didn't work." }); return; }
    setMedia((m) => [{ id: d.id!, alt: f.name }, ...m]);
    edit(() => ({ text: `![Describe the image](${d.src} "Caption")`, block: true }));
  };

  const cur = cmp && (cmp[0] === "current" ? { body: a.body } : revisions.find((r) => r.id === cmp[0]));
  const other = cmp && revisions.find((r) => r.id === cmp[1]);
  const count = (v: string | null, max: number) => <span className={cx("tabular-nums", (v?.length ?? 0) > max ? "text-danger" : "")}>{v?.length ?? 0}/{max}</span>;

  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
      <div className="min-w-0 space-y-4">
        {msg && <Notice tone={msg.tone === "success" ? "success" : "error"}>{msg.text}</Notice>}
        <div className="grid gap-4 rounded border border-line bg-white p-4 md:grid-cols-2">
          <Field label="Title" required className="md:col-span-2"><Input value={a.title} maxLength={140} onChange={(e) => { set("title", e.target.value); if (!slugTouched) set("slug", slugify(e.target.value)); }} /></Field>
          <Field label="Slug" hint={`/help/articles/${a.slug || "…"}`} required><Input value={a.slug} maxLength={120} onChange={(e) => { setSlugTouched(true); set("slug", e.target.value.toLowerCase()); }} /></Field>
          <Field label="Category" required>
            <Select value={a.categoryId} onChange={(e) => set("categoryId", e.target.value)}>
              <option value="">Choose a category</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
            </Select>
          </Field>
          <Field label={<>Short description {count(a.description, 400)}</>} hint="The introduction under the title, and the default meta description." required className="md:col-span-2"><Textarea rows={2} value={a.description} onChange={(e) => set("description", e.target.value)} /></Field>
        </div>

        <div className="rounded border border-line bg-white">
          <div className="flex flex-wrap items-center gap-1 border-b border-line p-2" role="toolbar" aria-label="Formatting">
            <div className="mr-2 flex rounded border border-line p-0.5" role="tablist" aria-label="Editor view">
              {(["write", "preview"] as const).map((t) => <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={cx("rounded px-3 py-1 text-sm", tab === t ? "bg-ink text-white" : "text-muted hover:text-ink")}>{t === "write" ? "Write" : "Preview"}</button>)}
            </div>
            {tab === "write" && TOOLS.map((l) => <button key={l} type="button" onClick={() => tool(l)} className="rounded px-2 py-1 text-xs font-medium text-ink hover:bg-surface" disabled={busy === "image" && l === "Image"}>{l}</button>)}
            <input id="help-image" type="file" accept="image/png,image/jpeg,image/webp,image/gif" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) void upload(f); e.target.value = ""; }} />
          </div>
          {tab === "write" ? (
            <textarea id="help-body" aria-label="Article content" rows={28} value={a.body} onChange={(e) => set("body", e.target.value)} className="block w-full resize-y bg-white px-3 py-2 font-mono text-[13px] leading-6 text-ink outline-none focus-visible:ring-2 focus-visible:ring-brand-green/40" />
          ) : (
            <div className="site bg-cream p-6 md:p-10">
              <p className="text-sm font-semibold text-olive">{categories.find((c) => c.id === a.categoryId)?.title ?? "No category"}</p>
              <h1 className="display mt-2 text-[40px] leading-tight text-black">{a.title || "Untitled"}</h1>
              <p className="mt-3 max-w-[44rem] text-[18px] leading-8 text-cream-muted">{a.description}</p>
              <div className="mt-8 max-w-[44rem]"><ArticleBody blocks={blocks} imageBase="/api/admin/help/media" /></div>
            </div>
          )}
          <div className="flex flex-wrap gap-x-4 gap-y-1 border-t border-line px-3 py-2 text-xs text-muted">
            <span>{words} words · {Math.max(1, Math.round(words / 200))} min read</span>
            {missing.length > 0 && <span className="text-danger">Values not set: {missing.join(", ")} (add |fallback words)</span>}
            <span>Values: {"{{price:pack_starter}} {{credits:pack_growth}} {{reveal:email}} {{reveal:phone}} {{validity}} {{packs}} {{contact}} {{key|fallback}}"}</span>
          </div>
        </div>

        <div className="grid gap-4 rounded border border-line bg-white p-4 md:grid-cols-2">
          <Field label="Tags" hint="Comma-separated. Searched with the article."><Input value={a.tags.join(", ")} onChange={(e) => set("tags", e.target.value.split(",").map((t) => t.trim().toLowerCase()).filter(Boolean))} /></Field>
          <Field label="Related articles" hint="Comma-separated slugs."><Input list="help-slugs" value={a.related.join(", ")} onChange={(e) => set("related", e.target.value.split(",").map((t) => t.trim()).filter(Boolean))} /></Field>
          <datalist id="help-slugs">{slugs.map((s) => <option key={s} value={s} />)}</datalist>
          <Field label={<>SEO title {count(a.seoTitle, 70)}</>} hint="Empty: the title + “| UAEGTM Help”." optional><Input value={a.seoTitle ?? ""} onChange={(e) => set("seoTitle", e.target.value || null)} /></Field>
          <Field label={<>Meta description {count(a.metaDescription, 170)}</>} hint="Empty: the short description." optional><Input value={a.metaDescription ?? ""} onChange={(e) => set("metaDescription", e.target.value || null)} /></Field>
          <Field label="Canonical URL" hint="Only when this article copies another page. Leaves it out of the sitemap." optional><Input value={a.canonical ?? ""} placeholder="https://" onChange={(e) => set("canonical", e.target.value || null)} /></Field>
          <Field label="Author"><Input value={a.author} maxLength={80} onChange={(e) => set("author", e.target.value)} /></Field>
          <Field label="Featured image" hint="Used when the article is shared." optional>
            <Select value={a.featuredImage ?? ""} onChange={(e) => set("featuredImage", e.target.value || null)}>
              <option value="">None</option>
              {media.map((m) => <option key={m.id} value={m.id}>{m.alt || m.id}</option>)}
            </Select>
          </Field>
          <div className="space-y-2 self-end">
            <Choice label="Featured on the Help Center home" checked={a.featured} onChange={(e) => set("featured", e.target.checked)} />
            <Choice label="Getting started guide" checked={a.gettingStarted} onChange={(e) => set("gettingStarted", e.target.checked)} />
          </div>
        </div>
      </div>

      <aside className="space-y-4">
        <div className="space-y-3 rounded border border-line bg-white p-4">
          <div className="flex items-center justify-between"><p className="text-sm font-semibold">Status</p><StatusBadge tone={STATUS_TONE[a.status] ?? "neutral"}>{a.id ? a.status : "new"}</StatusBadge></div>
          <dl className="space-y-1 text-xs text-muted">
            <div className="flex justify-between gap-2"><dt>Created</dt><dd>{uae(a.createdAt)}</dd></div>
            <div className="flex justify-between gap-2"><dt>Updated</dt><dd>{uae(a.updatedAt)}</dd></div>
            <div className="flex justify-between gap-2"><dt>Published</dt><dd>{uae(a.publishedAt)}</dd></div>
            {a.status === "scheduled" && <div className="flex justify-between gap-2"><dt>Scheduled</dt><dd>{uae(a.scheduledAt)}</dd></div>}
          </dl>
          <Field label="Change note" optional><Input value={note} maxLength={200} placeholder="What changed" onChange={(e) => setNote(e.target.value)} /></Field>
          <Button className="w-full" busy={busy === "save"} onClick={() => void save()}>{a.id ? "Save changes" : "Save draft"}</Button>
          {a.id && (
            <div className="space-y-2 border-t border-line pt-3">
              {a.status !== "published" && <Button variant="secondary" className="w-full" busy={busy === "published"} onClick={() => void status("published", {}, "Published.")}>Save and publish</Button>}
              {a.status === "published" && <Button variant="secondary" className="w-full" busy={busy === "unpublished"} onClick={() => void status("unpublished", {}, "Unpublished.")}>Unpublish</Button>}
              <div className="flex gap-2">
                <Input type="datetime-local" aria-label="Publish at (UAE time)" value={when} onChange={(e) => setWhen(e.target.value)} />
                <Button variant="secondary" disabled={!when} busy={busy === "scheduled"} onClick={() => void status("scheduled", { scheduledAt: `${when}:00+04:00` }, "Scheduled.")}>Schedule</Button>
              </div>
              <p className="text-xs text-muted">Times are UAE time. Scheduled articles go live within 15 minutes of the time.</p>
              <div className="flex flex-wrap gap-2">
                {a.status !== "draft" && <Button size="sm" variant="quiet" onClick={() => void status("draft", {}, "Moved to drafts.")}>Move to drafts</Button>}
                {a.status !== "archived" && <Button size="sm" variant="quiet" onClick={() => void status("archived", {}, "Archived.")}>Archive</Button>}
                <Button size="sm" variant="quiet" busy={busy === "dup"} onClick={async () => { const r = await call("dup", { op: "duplicate", id: a.id }); if (r.ok) router.push(`/admin/help/articles/${r.data.id as string}`); }}>Duplicate</Button>
                {a.status === "published" && <a className="rounded px-2 py-1 text-xs font-medium text-brand-green hover:underline" href={`/help/articles/${a.slug}`} target="_blank" rel="noreferrer">View live</a>}
                <Button size="sm" variant="danger" onClick={() => setDel(true)}>Delete</Button>
              </div>
            </div>
          )}
          {dirty && a.id && <p className="text-xs text-warn">Unsaved changes.</p>}
        </div>

        {a.id && (
          <div className="rounded border border-line bg-white p-4">
            <p className="text-sm font-semibold">Revisions</p>
            <p className="mt-1 text-xs text-muted">Every save is kept. Compare any two, or restore one (restoring saves a new revision).</p>
            <ol className="mt-3 max-h-[28rem] space-y-2 overflow-y-auto text-xs">
              {revisions.map((r, i) => (
                <li key={r.id} className="rounded border border-line p-2">
                  <p className="font-medium text-ink">{uae(r.createdAt)}{i === 0 && <span className="ml-1 text-muted">(latest)</span>}</p>
                  <p className="text-muted">{r.changedBy}{r.note ? ` · ${r.note}` : ""}</p>
                  <div className="mt-1.5 flex gap-2">
                    <button type="button" className="font-medium text-brand-green hover:underline" onClick={() => setCmp(["current", r.id])}>Compare with editor</button>
                    {revisions[i + 1] && <button type="button" className="font-medium text-brand-green hover:underline" onClick={() => setCmp([revisions[i + 1].id, r.id])}>Compare with previous</button>}
                    {i > 0 && <button type="button" className="font-medium text-brand-green hover:underline" onClick={async () => { const x = await call("restore", { op: "restore", id: a.id, revisionId: r.id }, "Revision restored."); if (x.ok) { router.refresh(); location.reload(); } }}>Restore</button>}
                  </div>
                </li>
              ))}
            </ol>
          </div>
        )}
      </aside>

      {cmp && cur && other && (
        <div className="xl:col-span-2">
          <div className="rounded border border-line bg-white">
            <div className="flex items-center justify-between border-b border-line px-4 py-2"><p className="text-sm font-semibold">Changes {cmp[0] === "current" ? "from that revision to the editor" : "in that revision"}</p><Button size="sm" variant="quiet" onClick={() => setCmp(null)}>Close</Button></div>
            <pre className="max-h-[32rem] overflow-auto p-4 font-mono text-[12.5px] leading-5" tabIndex={0} aria-label="Differences">
              {(cmp[0] === "current" ? diff(other.body, cur.body) : diff((cur as EditorRevision).body, other.body)).map((d, i) => (
                <div key={i} className={d.k === "add" ? "bg-brand-green-tint text-ink" : d.k === "del" ? "bg-danger-tint text-ink line-through decoration-danger/50" : "text-muted"}>{d.k === "add" ? "+ " : d.k === "del" ? "- " : "  "}{d.v || " "}</div>
              ))}
            </pre>
          </div>
        </div>
      )}

      <ConfirmDialog open={del} title="Delete this article?" confirmLabel="Delete for good" busy={busy === "delete"} confirmDisabled={confirmSlug !== a.slug} onCancel={() => { setDel(false); setConfirmSlug(""); }} onConfirm={async () => { const r = await call("delete", { op: "delete", id: a.id, confirm: confirmSlug }); if (r.ok) router.push("/admin/help"); }}>
        <p className="text-sm">The article, its revisions and its feedback are deleted and can&apos;t be restored. To hide it instead, unpublish or archive it.</p>
        <Field label={<>Type <code>{a.slug}</code> to confirm</>} className="mt-3"><Input value={confirmSlug} onChange={(e) => setConfirmSlug(e.target.value)} /></Field>
      </ConfirmDialog>
    </div>
  );
}
