"use client";
// Admin → Blog article editor (C-141). The writing area, a formatting toolbar that inserts the article format's
// blocks, a live preview drawn by the public renderer, and a settings panel (publishing, topic, authors, tags,
// featured image, SEO, social and reference fields). Autosave keeps the work: every change is saved a moment after
// typing stops, kept in this browser until the server has it, and never written over someone's newer version.
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BlogBody } from "@/components/blog/blog-body";
import { Button, Choice, ConfirmDialog, cx, Dialog, Field, Input, Menu, Notice, Select, StatusBadge, Textarea, useToast, type MenuItem, type StatusTone } from "@/components/ui";
import { blocksOf, cleanContent, publishProblems, readingMinutes, type Content } from "@/lib/blog/content";
import { dateText, isoToUaeLocal, uaeLocalToIso } from "@/lib/blog/format";
import { seoChecks, seoTitleOf, metaOf } from "@/lib/blog/seo";
import type { Media, Status } from "@/lib/blog/service";
import { slugify, textOf, wordCount } from "@/lib/help/markdown";
import { CtaPicker, LinkPicker, MediaPicker, thumb, ADMIN_MEDIA, type LinkTarget } from "./pickers";
import { blogPost, uploadImage } from "./post";

export type EditorMeta = { id: string; status: Status; version: number; liveSlug: string; publishedAt: string | null; scheduledAt: string | null; modifiedAt: string | null; updatedAt: string; updatedBy: string; hasDraft: boolean; views: number };
export type EditorRevision = { id: string; version: number; status: string; note: string | null; changedBy: string; createdAt: string; title: string };
type Opt = { id: string; title?: string; name?: string };

const LABEL: Record<Status, string> = { draft: "Draft", review: "In review", scheduled: "Scheduled", published: "Published", unpublished: "Unpublished", archived: "Archived" };
const TONE: Record<Status, StatusTone> = { draft: "neutral", review: "info", scheduled: "info", published: "ok", unpublished: "warn", archived: "neutral" };
const uae = (iso: string | null) => (iso ? `${new Date(iso).toLocaleString("en-GB", { timeZone: "Asia/Dubai", dateStyle: "medium", timeStyle: "short" })} UAE` : "—");
type SaveState = { k: "saved"; at: string } | { k: "saving" } | { k: "error"; msg: string } | { k: "conflict"; msg: string };

export function ArticleEditor(props: {
  meta: EditorMeta; content: Content; categories: Opt[]; tags: Opt[]; authors: Opt[]; live: { id: string; slug: string; title: string }[];
  sitePaths: string[]; pages: LinkTarget[]; media: Media[]; revisions: EditorRevision[]; site: string;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [meta, setMeta] = useState(props.meta);
  const [c, setC] = useState<Content>(props.content);
  const [save, setSave] = useState<SaveState>({ k: "saved", at: props.meta.updatedAt });
  const [media, setMedia] = useState(() => new Map(props.media.map((m) => [m.id, m])));
  const [tags, setTags] = useState(props.tags);
  const [view, setView] = useState<"write" | "split" | "preview">("write");
  const [focus, setFocus] = useState(false);
  const [panel, setPanel] = useState<"publish" | "seo" | "reference" | "history">("publish");
  const [dialog, setDialog] = useState<null | "image" | "gallery" | "cover" | "og" | "link" | "cta" | "video" | "schedule" | "delete" | "device">(null);
  const [device, setDevice] = useState<"desktop" | "tablet" | "mobile">("desktop");
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [slugTouched, setSlugTouched] = useState(!!props.meta.publishedAt || !props.content.slug.startsWith("untitled-"));
  const [restorable, setRestorable] = useState<Content | null>(null);
  const [when, setWhen] = useState(props.meta.scheduledAt ? isoToUaeLocal(props.meta.scheduledAt) : "");
  const [confirmSlug, setConfirmSlug] = useState("");
  const [video, setVideo] = useState({ url: "", caption: "" });
  const [tagInput, setTagInput] = useState("");
  const [selection, setSelection] = useState("");
  const body = useRef<HTMLTextAreaElement>(null);
  const saved = useRef(JSON.stringify(props.content));
  const [savedJson, setSavedJson] = useState(() => JSON.stringify(props.content));
  const versionRef = useRef(props.meta.version);
  const inflight = useRef<Promise<boolean> | null>(null);
  const LOCAL = `blog-draft:${props.meta.id}`;

  const json = JSON.stringify(c);
  const dirty = json !== savedJson;
  const blocks = useMemo(() => blocksOf(c), [c]);
  const words = wordCount(textOf(blocks));
  const set = <K extends keyof Content>(k: K, v: Content[K]) => setC((p) => ({ ...p, [k]: v }));
  const setSeo = <K extends keyof Content["seo"]>(k: K, v: Content["seo"][K]) => setC((p) => ({ ...p, seo: { ...p.seo, [k]: v } }));
  const setGeo = <K extends keyof Content["geo"]>(k: K, v: Content["geo"][K]) => setC((p) => ({ ...p, geo: { ...p.geo, [k]: v } }));
  const liveSlugs = useMemo(() => new Set(props.live.filter((x) => x.id !== meta.id).map((x) => x.slug)), [props.live, meta.id]);
  const checks = useMemo(() => seoChecks(c, { liveSlugs, sitePaths: new Set(props.sitePaths), media, dated: !!(meta.publishedAt || meta.scheduledAt) }), [c, liveSlugs, props.sitePaths, media, meta.publishedAt, meta.scheduledAt]);
  const problems = publishProblems(c);
  const targets = useMemo<LinkTarget[]>(() => [...props.pages, ...props.live.filter((x) => x.id !== meta.id).map((x) => ({ label: x.title, href: `/blog/${x.slug}`, kind: "article" as const }))], [props.pages, props.live, meta.id]);

  // ---------------------------------------------------------------- saving

  /** Saves the current content. Autosave passes no note; "Save version" names it (and keeps a revision). */
  const doSave = useCallback(async (note?: string): Promise<boolean> => {
    if (inflight.current) await inflight.current;
    const snapshot = JSON.stringify(c);
    if (note === undefined && snapshot === saved.current) return true;
    setSave({ k: "saving" });
    const run = (async () => {
      const r = await blogPost({ op: note === undefined ? "autosave" : "save", id: meta.id, version: versionRef.current, content: JSON.parse(snapshot), note });
      if (r.ok) {
        versionRef.current = Number(r.data.version);
        saved.current = snapshot;
        setSavedJson(snapshot);
        try { localStorage.removeItem(LOCAL); } catch { /* storage unavailable */ }
        setMeta((m) => ({ ...m, version: Number(r.data.version), updatedAt: String(r.data.savedAt), hasDraft: m.status === "published" || m.hasDraft }));
        if (String(r.data.slug) !== c.slug) setC((p) => ({ ...p, slug: String(r.data.slug) }));
        setSave({ k: "saved", at: String(r.data.savedAt) });
        return true;
      }
      if (r.status === 409) setSave({ k: "conflict", msg: r.error });
      else setSave({ k: "error", msg: r.error });
      return false;
    })();
    inflight.current = run;
    const ok = await run;
    inflight.current = null;
    return ok;
  }, [c, meta.id, LOCAL]);

  // Autosave a moment after typing stops; keep a copy in this browser until the server confirms it.
  useEffect(() => {
    if (!dirty) return;
    try { localStorage.setItem(LOCAL, JSON.stringify({ version: versionRef.current, content: c, at: Date.now() })); } catch { /* storage unavailable */ }
    if (save.k === "conflict") return;
    const t = setTimeout(() => void doSave(), 2500);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [json]);
  // After a failed save, try again every 15 seconds (stops on a conflict: that needs a person).
  useEffect(() => {
    if (save.k !== "error") return;
    const t = setTimeout(() => void doSave(), 15_000);
    return () => clearTimeout(t);
  }, [save, doSave]);
  // Unsaved work from an earlier visit in this browser, made on the version the server still has.
  useEffect(() => {
    try {
      const raw = localStorage.getItem(LOCAL);
      if (!raw) return;
      const x = JSON.parse(raw) as { version: number; content: unknown };
      const local = cleanContent(x.content);
      if (x.version === props.meta.version && JSON.stringify(local) !== JSON.stringify(props.content)) setTimeout(() => setRestorable(local), 0);
      else localStorage.removeItem(LOCAL);
    } catch { /* ignore */ }
  }, [LOCAL, props.meta.version, props.content]);
  // Warn before leaving with unsaved changes.
  useEffect(() => {
    const h = (e: BeforeUnloadEvent) => { if (dirty || save.k === "saving") { e.preventDefault(); e.returnValue = ""; } };
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [dirty, save.k]);
  // Ctrl/Cmd+S saves a version.
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") { e.preventDefault(); void doSave("Saved").then((ok) => ok && toast({ title: "Version saved." })); } };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [doSave, toast]);

  /** Status changes: save first (so they act on what's on screen), then the change, then reload the page data. */
  const act = async (key: string, body: Record<string, unknown>, ok: string, after?: (d: Record<string, unknown>) => void) => {
    setErr(null);
    if (save.k === "conflict") return setErr("Reload to see the newer version before making this change.");
    setBusy(key);
    if (dirty && !(await doSave())) { setBusy(null); return; }
    const r = await blogPost({ id: meta.id, version: versionRef.current, ...body });
    setBusy(null);
    if (!r.ok) { setErr(r.error); return false; }
    toast({ title: ok });
    try { localStorage.removeItem(LOCAL); } catch { /* ignore */ }
    if (after) after(r.data); else router.refresh();
    return true;
  };

  // ---------------------------------------------------------------- writing helpers

  const insert = (fn: (sel: string) => { text: string; block?: boolean }) => {
    const el = body.current;
    const s = el?.selectionStart ?? c.body.length, e = el?.selectionEnd ?? c.body.length;
    const r = fn(c.body.slice(s, e));
    const before = c.body.slice(0, s), after = c.body.slice(e);
    const text = r.block ? `${before && !before.endsWith("\n\n") ? (before.endsWith("\n") ? "\n" : "\n\n") : ""}${r.text}\n\n` : r.text;
    set("body", before + text + after);
    requestAnimationFrame(() => { if (!el) return; el.focus(); el.selectionStart = el.selectionEnd = s + text.length; });
  };
  const lines = (sel: string, prefix: (i: number) => string, fallback: string) => (sel || fallback).split("\n").map((l, i) => `${prefix(i)}${l.replace(/^([-*>]|\d+\.)\s+/, "")}`).join("\n");
  const TOOLS: [string, string][] = [
    ["H2", "Section heading"],
    ["H3", "Subheading"],
    ["H4", "Minor heading"],
    ["B", "Bold"],
    ["I", "Italic"],
    ["Link", "Link"],
    ["• List", "Bulleted list"],
    ["1. List", "Numbered list"],
    ["Quote", "Pull quote"],
    ["Note", "Callout: note"],
    ["Tip", "Callout: tip"],
    ["Warning", "Callout: warning"],
    ["Table", "Table"],
    ["Steps", "Numbered steps"],
    ["Image", "Image"],
    ["Gallery", "Image gallery"],
    ["Video", "Video (YouTube or Vimeo)"],
    ["Product", "UAEGTM product box"],
    ["Code", "Code block"],
    ["—", "Divider"],
  ];
  function tool(k: string) {
    switch (k) {
      case "H2": return void insert((s) => ({ text: `## ${s || "Section heading"}`, block: true }));
      case "H3": return void insert((s) => ({ text: `### ${s || "Subheading"}`, block: true }));
      case "H4": return void insert((s) => ({ text: `#### ${s || "Minor heading"}`, block: true }));
      case "B": return void insert((s) => ({ text: `**${s || "bold text"}**` }));
      case "I": return void insert((s) => ({ text: `*${s || "italic text"}*` }));
      case "Link": { const el = body.current; setSelection(el ? c.body.slice(el.selectionStart, el.selectionEnd) : ""); setDialog("link"); return; }
      case "• List": return void insert((s) => ({ text: lines(s, () => "- ", "First point\nSecond point"), block: true }));
      case "1. List": return void insert((s) => ({ text: lines(s, (i) => `${i + 1}. `, "First step\nSecond step"), block: true }));
      case "Quote": return void insert((s) => ({ text: `> ${s || "A line worth repeating."}\n> — Who said it`, block: true }));
      case "Note": return void insert((s) => ({ text: `> [!NOTE] ${s || "Something the reader should know."}`, block: true }));
      case "Tip": return void insert((s) => ({ text: `> [!TIP] ${s || "A shortcut worth knowing."}`, block: true }));
      case "Warning": return void insert((s) => ({ text: `> [!WARNING] ${s || "Something to be careful about."}`, block: true }));
      case "Table": return void insert(() => ({ text: "| Option | What it means |\n|---|---|\n| First | Detail |\n| Second | Detail |", block: true }));
      case "Steps": return void insert(() => ({ text: ":::steps\n1. First step: what to do\n2. Second step: what to do\n:::", block: true }));
      case "Image": return void setDialog("image");
      case "Gallery": return void setDialog("gallery");
      case "Video": { setVideo({ url: "", caption: "" }); setDialog("video"); return; }
      case "Product": return void setDialog("cta");
      case "Code": return void insert((s) => ({ text: "```\n" + (s || "code") + "\n```", block: true }));
      case "—": return void insert(() => ({ text: "---", block: true }));
    }
  }
  const imageLine = (m: Media) => `![${m.alt}](/blog/media/${m.id}${m.caption ? ` "${m.caption.replace(/"/g, "'")}"` : ""})`;
  const addMedia = (m: Media) => setMedia((x) => new Map(x).set(m.id, m));
  const uploadDropped = async (files: FileList | null) => {
    const list = [...(files ?? [])].filter((f) => f.type.startsWith("image/")).slice(0, 6);
    if (!list.length) return false;
    for (const f of list) {
      const r = await uploadImage(f);
      if (!r.ok) { setErr(`${f.name}: ${r.error}`); continue; }
      const m = r.data.media as Media;
      addMedia(m);
      insert(() => ({ text: imageLine(m), block: true }));
      toast({ title: "Image added. Give it alt text in Media or in the image line." });
    }
    return true;
  };

  // ---------------------------------------------------------------- render

  const statusLine = save.k === "saving" ? "Saving…" : save.k === "saved" && dirty ? "Unsaved changes" : save.k === "saved" ? `Saved ${uae(save.at).replace(/^.*?, /, "")}` : save.k === "error" ? "Not saved, retrying" : "Not saved";
  const isPublished = meta.status === "published";
  const canSchedule = !isPublished && meta.status !== "archived";
  const more: MenuItem[] = [
    { label: "Save version", onSelect: () => void doSave("Saved").then((ok) => ok && toast({ title: "Version saved." })) },
    { label: "Duplicate", onSelect: () => void act("dup", { op: "duplicate" }, "Copy created as a draft.", (d) => router.push(`/admin/blog/articles/${String(d.id)}`)) },
    ...(meta.status === "draft" || meta.status === "unpublished" ? [{ label: "Send for review", onSelect: () => void act("review", { op: "move", kind: "review" }, "Sent for review.") }] : []),
    ...(meta.status === "review" || meta.status === "scheduled" ? [{ label: meta.status === "scheduled" ? "Cancel schedule (back to draft)" : "Back to draft", onSelect: () => void act("draft", { op: "move", kind: "draft" }, "Moved back to draft.") }] : []),
    ...(isPublished && meta.hasDraft ? [{ label: "Discard unpublished changes", onSelect: () => void act("discard", { op: "discard" }, "Changes discarded. The published version is unchanged.", () => { try { localStorage.removeItem(LOCAL); } catch { /* */ } location.reload(); }) }] : []),
    ...(isPublished || meta.status === "scheduled" ? [{ label: "Unpublish", onSelect: () => void act("unpub", { op: "move", kind: "unpublished" }, "Unpublished: the page is no longer public.") }] : []),
    ...(meta.status === "archived" ? [{ label: "Restore from archive", onSelect: () => void act("restore", { op: "move", kind: "restore" }, "Restored as a draft.") }] : [{ label: "Archive", onSelect: () => void act("archive", { op: "move", kind: "archived" }, "Archived.") }]),
    ...(!isPublished && meta.status !== "scheduled" ? [{ label: "Delete…", danger: true, onSelect: () => { setConfirmSlug(""); setDialog("delete"); } }] : []),
  ];
  const preview = <div className="rounded border border-line bg-white px-6 py-8"><article className="mx-auto max-w-[680px] font-[family-name:var(--font-outfit)]"><h1 className="text-[34px] font-semibold leading-tight text-[#30342D]">{c.title || "Untitled article"}</h1>{c.excerpt && <p className="mt-3 text-[18px] leading-8 text-[#596055]">{c.excerpt}</p>}<div className="mt-8"><BlogBody blocks={blocks} m={{ media, base: ADMIN_MEDIA }} /></div></article></div>;
  const field = "w-full rounded border border-line-strong bg-white px-3 py-2 text-sm";
  const fixes = checks.filter((x) => x.level === "fix" && !x.ok).length;

  return (
    <div className={cx(focus && "fixed inset-0 z-40 overflow-y-auto bg-white p-4 md:p-8")}>
      {/* Top bar */}
      <div className="sticky top-0 z-20 -mx-1 mb-4 flex flex-wrap items-center gap-2 border-b border-line bg-white/95 px-1 py-2 backdrop-blur">
        <StatusBadge tone={TONE[meta.status]}>{LABEL[meta.status]}</StatusBadge>
        {isPublished && meta.hasDraft && <span className="text-xs font-medium text-warn">Unpublished changes</span>}
        <span role="status" aria-live="polite" className={cx("text-xs", save.k === "error" || save.k === "conflict" ? "text-danger" : "text-muted")}>{statusLine}</span>
        <span className="text-xs text-muted">{words.toLocaleString("en-US")} words, {readingMinutes(words)} min</span>
        <span className="ml-auto flex flex-wrap items-center gap-2">
          <Button size="sm" variant="quiet" onClick={() => setFocus((v) => !v)} aria-pressed={focus}>{focus ? "Exit focus" : "Focus"}</Button>
          <Button size="sm" variant="secondary" busy={busy === "prev"} onClick={async () => { setBusy("prev"); const ok = !dirty || (await doSave()); setBusy(null); if (ok) setDialog("device"); }}>Preview</Button>
          {canSchedule && <Button size="sm" variant="secondary" onClick={() => setDialog("schedule")}>{meta.status === "scheduled" ? "Reschedule" : "Schedule"}</Button>}
          {meta.status !== "archived" && <Button size="sm" busy={busy === "pub"} disabled={problems.length > 0 || (isPublished && !meta.hasDraft && !dirty)} onClick={() => void act("pub", { op: "publish" }, isPublished ? "Changes published." : "Published.")} title={problems[0]}>{isPublished ? "Publish changes" : "Publish"}</Button>}
          <Menu label="More article actions" trigger="More" items={more} />
        </span>
      </div>

      {restorable && (
        <Notice tone="warn" title="Unsaved changes found in this browser" className="mb-4">
          <p>Changes you made here earlier weren&apos;t saved to the server.</p>
          <div className="mt-2 flex gap-2"><Button size="sm" onClick={() => { setC(restorable); setRestorable(null); }}>Restore them</Button><Button size="sm" variant="quiet" onClick={() => { try { localStorage.removeItem(LOCAL); } catch { /* */ } setRestorable(null); }}>Discard</Button></div>
        </Notice>
      )}
      {save.k === "conflict" && (
        <Notice tone="error" title="Someone else saved a newer version" className="mb-4">
          <p>{save.msg} Your changes are kept in this browser and haven&apos;t been written over theirs.</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <Button size="sm" onClick={() => location.reload()}>Reload their version</Button>
            <Button size="sm" variant="secondary" onClick={() => void blogPost({ op: "create", content: { ...c, slug: `${c.slug}-copy`, title: `${c.title} (my version)` } }).then((r) => r.ok && router.push(`/admin/blog/articles/${String(r.data.id)}`))}>Save mine as a new draft</Button>
          </div>
        </Notice>
      )}
      {save.k === "error" && <Notice tone="error" className="mb-4">{save.msg} <button type="button" className="font-medium underline" onClick={() => void doSave()}>Try now</button></Notice>}
      {err && <Notice tone="error" className="mb-4">{err}</Notice>}

      <div className={cx("grid gap-6", !focus && "xl:grid-cols-[minmax(0,1fr)_22rem]")}>
        {/* Main editor */}
        <div className="min-w-0 space-y-4">
          <div>
            <label htmlFor="b-title" className="sr-only">Title</label>
            <textarea id="b-title" rows={1} value={c.title} placeholder="Article title" maxLength={140}
              onChange={(e) => { const title = e.target.value.replace(/\n/g, " "); setC((p) => ({ ...p, title, slug: slugTouched ? p.slug : slugify(title) || p.slug })); }}
              className="w-full resize-none border-0 bg-transparent p-0 text-[30px] font-semibold leading-tight text-ink outline-none placeholder:text-subtle [field-sizing:content]" />
            <div className="mt-2 flex flex-wrap items-center gap-1 text-sm text-muted">
              <label htmlFor="b-slug">{props.site.replace(/^https?:\/\//, "")}/blog/</label>
              <input id="b-slug" value={c.slug} maxLength={100} onChange={(e) => { setSlugTouched(true); set("slug", e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-")); }} className="min-w-[12rem] flex-1 rounded border border-transparent px-1 py-0.5 text-ink hover:border-line focus:border-brand-green focus:outline-none" />
            </div>
            {meta.publishedAt && c.slug !== meta.liveSlug && <p className="mt-1 text-xs text-warn">The old address /blog/{meta.liveSlug} will redirect to the new one once you publish.</p>}
          </div>
          <Field label="Excerpt" hint={`${c.excerpt.length}/320. Shown under the headline, on cards and in search results when there's no meta description.`}>
            <Textarea rows={2} value={c.excerpt} maxLength={320} onChange={(e) => set("excerpt", e.target.value)} />
          </Field>

          <div className="rounded border border-line bg-white">
            <div className="flex flex-wrap items-center gap-1 border-b border-line px-2 py-1.5" role="toolbar" aria-label="Formatting">
              {TOOLS.map(([k, label]) => <button key={k} type="button" title={label} aria-label={`${k}, ${label}`} onClick={() => tool(k)} className="rounded px-2 py-1 text-xs font-medium text-ink hover:bg-surface">{k}</button>)}
              <span className="ml-auto flex rounded border border-line text-xs" role="group" aria-label="View">
                {(["write", "split", "preview"] as const).map((v) => <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)} className={cx("px-2.5 py-1 capitalize", view === v ? "bg-ink text-white" : "text-muted hover:text-ink")}>{v}</button>)}
              </span>
            </div>
            <div className={cx(view === "split" && "grid lg:grid-cols-2")}>
              {view !== "preview" && (
                <div className="relative">
                  <label htmlFor="b-body" className="sr-only">Article text</label>
                  <textarea id="b-body" ref={body} value={c.body} onChange={(e) => set("body", e.target.value)} spellCheck
                    onDragOver={(e) => { if ([...e.dataTransfer.items].some((i) => i.kind === "file")) e.preventDefault(); }}
                    onDrop={(e) => { if (e.dataTransfer.files.length) { e.preventDefault(); void uploadDropped(e.dataTransfer.files); } }}
                    onPaste={(e) => { if (e.clipboardData.files.length) { e.preventDefault(); void uploadDropped(e.clipboardData.files); } }}
                    placeholder={"Write the article here.\n\n## A section heading\n\nParagraphs, **bold**, *italic*, [links](/pricing). Drop images here to upload them."}
                    className="block min-h-[60vh] w-full resize-y border-0 bg-white px-6 py-5 text-[16px] leading-[1.75] text-ink outline-none" />
                </div>
              )}
              {view !== "write" && <div className={cx("max-h-[80vh] overflow-y-auto", view === "split" && "border-l border-line")}>{preview}</div>}
            </div>
          </div>
          <details className="rounded border border-line bg-surface px-4 py-3 text-sm">
            <summary className="cursor-pointer font-medium">Article format reference</summary>
            <ul className="mt-2 grid gap-1 font-mono text-xs text-muted sm:grid-cols-2">
              <li>## Section · ### Subheading · #### Minor</li><li>**bold** · *italic* · `code`</li><li>[text](/pricing) · [text](https://…)</li><li>- bullet · 1. numbered</li>
              <li>&gt; quote, then &gt; — who said it</li><li>&gt; [!NOTE] · [!TIP] · [!WARNING] text</li><li>| a | b | then |---|---|</li><li>![alt](/blog/media/ID &quot;caption&quot;)</li>
              <li>:::gallery … images … :::</li><li>!video(https://youtu.be/ID &quot;caption&quot;)</li><li>:::cta b2b (product box)</li><li>--- (divider) · ```code```</li>
            </ul>
          </details>
        </div>

        {/* Settings panel */}
        {!focus && (
          <aside className="space-y-4" aria-label="Article settings">
            <div className="flex rounded border border-line text-xs" role="tablist" aria-label="Settings">
              {([["publish", "Publish"], ["seo", `SEO${fixes ? ` (${fixes})` : ""}`], ["reference", "Reference"], ["history", "History"]] as const).map(([k, l]) => (
                <button key={k} type="button" role="tab" aria-selected={panel === k} onClick={() => setPanel(k)} className={cx("flex-1 px-2 py-1.5 font-medium", panel === k ? "bg-ink text-white" : "text-muted hover:text-ink")}>{l}</button>
              ))}
            </div>

            {panel === "publish" && (
              <div className="space-y-4 rounded border border-line bg-white p-4">
                <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs">
                  <dt className="text-muted">Status</dt><dd>{LABEL[meta.status]}</dd>
                  <dt className="text-muted">Published</dt><dd>{uae(meta.publishedAt)}</dd>
                  {meta.status === "scheduled" && <><dt className="text-muted">Goes live</dt><dd>{uae(meta.scheduledAt)}</dd></>}
                  {meta.modifiedAt && <><dt className="text-muted">Last update</dt><dd>{uae(meta.modifiedAt)}</dd></>}
                  <dt className="text-muted">Views</dt><dd>{meta.views.toLocaleString("en-US")}</dd>
                </dl>
                {problems.length > 0 && <Notice tone="warn" title="Before publishing">{problems.map((p) => <p key={p}>{p}</p>)}</Notice>}
                <Field label="Topic">
                  <Select value={c.categoryId ?? ""} onChange={(e) => set("categoryId", e.target.value || null)}><option value="">Choose a topic</option>{props.categories.map((x) => <option key={x.id} value={x.id}>{x.title}</option>)}</Select>
                </Field>
                <fieldset>
                  <legend className="mb-1 text-sm font-medium">Authors</legend>
                  <div className="space-y-1.5">{props.authors.map((x) => <Choice key={x.id} label={x.name ?? ""} checked={c.authorIds.includes(x.id)} onChange={(e) => set("authorIds", e.target.checked ? [...c.authorIds, x.id].slice(0, 4) : c.authorIds.filter((y) => y !== x.id))} />)}</div>
                </fieldset>
                <div>
                  <p className="mb-1 text-sm font-medium" id="tags-label">Tags</p>
                  <ul className="mb-2 flex flex-wrap gap-1.5" aria-labelledby="tags-label">
                    {c.tagIds.map((id) => { const t = tags.find((x) => x.id === id); return t ? <li key={id} className="inline-flex items-center gap-1 rounded-full bg-surface px-2.5 py-0.5 text-xs">{t.name}<button type="button" aria-label={`Remove ${t.name}`} className="text-muted hover:text-ink" onClick={() => set("tagIds", c.tagIds.filter((y) => y !== id))}>×</button></li> : null; })}
                  </ul>
                  <form className="flex gap-2" onSubmit={async (e) => {
                    e.preventDefault();
                    const name = tagInput.trim();
                    if (!name) return;
                    const r = await blogPost({ op: "tag.quick", name });
                    if (!r.ok) return setErr(r.error);
                    const t = { id: String(r.data.id), name: String(r.data.name) };
                    setTags((x) => (x.some((y) => y.id === t.id) ? x : [...x, t]));
                    if (!c.tagIds.includes(t.id)) set("tagIds", [...c.tagIds, t.id].slice(0, 12));
                    setTagInput("");
                  }}>
                    <Input list="tag-options" aria-label="Add a tag" placeholder="Add a tag" value={tagInput} onChange={(e) => setTagInput(e.target.value)} maxLength={40} />
                    <datalist id="tag-options">{tags.filter((t) => !c.tagIds.includes(t.id)).map((t) => <option key={t.id} value={t.name} />)}</datalist>
                    <Button type="submit" size="sm" variant="secondary">Add</Button>
                  </form>
                </div>
                <div>
                  <p className="mb-1 text-sm font-medium">Featured image</p>
                  {c.cover && media.get(c.cover) ? (
                    <div className="space-y-2">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={thumb(media.get(c.cover)!)} alt={media.get(c.cover)!.alt} className="aspect-[16/10] w-full rounded border border-line object-cover" />
                      {!media.get(c.cover)!.alt && <p className="text-xs text-warn">This image has no alt text. Add it in Media.</p>}
                      <div className="flex gap-2"><Button size="sm" variant="secondary" onClick={() => setDialog("cover")}>Change</Button><Button size="sm" variant="quiet" onClick={() => set("cover", null)}>Remove</Button></div>
                    </div>
                  ) : <Button size="sm" variant="secondary" onClick={() => setDialog("cover")}>Choose image</Button>}
                </div>
                <Choice label="Feature on the Blog home" description="The newest featured article leads the page; others appear as editor's picks." checked={c.featured} onChange={(e) => set("featured", e.target.checked)} />
              </div>
            )}

            {panel === "seo" && (
              <div className="space-y-4 rounded border border-line bg-white p-4">
                <div className="rounded border border-line bg-surface p-3 text-sm">
                  <p className="truncate text-[15px] text-[#1a0dab]">{seoTitleOf(c)}</p>
                  <p className="truncate text-xs text-brand-green-hover">{props.site.replace(/^https?:\/\//, "")}/blog/{c.slug}</p>
                  <p className="line-clamp-2 text-xs text-muted">{metaOf(c) || "No description yet."}</p>
                </div>
                <ul className="space-y-1.5 text-xs">
                  {checks.map((x) => <li key={x.key} className="flex gap-2"><span aria-hidden className={x.ok ? "text-brand-green" : x.level === "fix" ? "text-danger" : "text-warn"}>{x.ok ? "✓" : x.level === "fix" ? "✕" : "!"}</span><span><span className="font-medium">{x.label}.</span> {x.detail}<span className="sr-only">{x.ok ? " Passes." : x.level === "fix" ? " Needs fixing." : " Advice."}</span></span></li>)}
                </ul>
                <p className="text-xs text-muted">These checks look at this article&apos;s own fields. Passing them doesn&apos;t mean the article will rank.</p>
                <Field label="SEO title" hint={`${c.seo.title.length}/70. Leave empty to use the title.`}><Input value={c.seo.title} maxLength={70} onChange={(e) => setSeo("title", e.target.value)} placeholder={`${c.title} | UAEGTM Blog`} /></Field>
                <Field label="Meta description" hint={`${c.seo.description.length}/170. Leave empty to use the excerpt.`}><Textarea rows={3} value={c.seo.description} maxLength={170} onChange={(e) => setSeo("description", e.target.value)} /></Field>
                <Field label="Focus keyword" optional><Input value={c.seo.focus} maxLength={80} onChange={(e) => setSeo("focus", e.target.value)} /></Field>
                <Field label="Secondary keywords" optional hint="One per line."><Textarea rows={2} value={c.seo.secondary.join("\n")} onChange={(e) => setSeo("secondary", e.target.value.split("\n"))} /></Field>
                <Field label="Canonical URL" optional hint="Only if this article first appeared at another address. Otherwise the article's own address is used."><Input value={c.seo.canonical} maxLength={300} onChange={(e) => setSeo("canonical", e.target.value)} placeholder="https://" /></Field>
                <Choice label="Let search engines index this article" checked={c.seo.index} onChange={(e) => setSeo("index", e.target.checked)} />
                <h3 className="border-t border-line pt-3 text-sm font-semibold">Social sharing</h3>
                <Field label="Share title" optional><Input value={c.seo.ogTitle} maxLength={100} onChange={(e) => setSeo("ogTitle", e.target.value)} placeholder={c.title} /></Field>
                <Field label="Share description" optional><Textarea rows={2} value={c.seo.ogDescription} maxLength={200} onChange={(e) => setSeo("ogDescription", e.target.value)} placeholder={metaOf(c)} /></Field>
                <div>
                  <p className="mb-1 text-sm font-medium">Share image <span className="font-normal text-muted">(optional, uses the featured image otherwise; 1200×630 works best)</span></p>
                  {c.seo.ogImage && media.get(c.seo.ogImage) ? <div className="space-y-2">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={thumb(media.get(c.seo.ogImage)!)} alt="" className="aspect-[1200/630] w-full rounded border border-line object-cover" /><Button size="sm" variant="quiet" onClick={() => setSeo("ogImage", null)}>Remove</Button></div> : <Button size="sm" variant="secondary" onClick={() => setDialog("og")}>Choose image</Button>}
                </div>
              </div>
            )}

            {panel === "reference" && (
              <div className="space-y-4 rounded border border-line bg-white p-4">
                <p className="text-xs text-muted">Optional. Filled in, these appear on the article and in its structured data. Empty ones show nothing.</p>
                <Field label="Summary" optional hint="Two or three sentences that answer the article's main question directly."><Textarea rows={3} value={c.geo.summary} maxLength={600} onChange={(e) => setGeo("summary", e.target.value)} /></Field>
                <Field label="Key takeaways" optional hint="One per line."><Textarea rows={3} value={c.geo.takeaways.join("\n")} onChange={(e) => setGeo("takeaways", e.target.value.split("\n"))} /></Field>
                <Field label="Questions this article answers" optional hint="One per line."><Textarea rows={3} value={c.geo.questions.join("\n")} onChange={(e) => setGeo("questions", e.target.value.split("\n"))} /></Field>
                <Field label="Related entities" optional hint="Organisations, places or concepts the article is about, one per line (e.g. DMCC, Dubai)."><Textarea rows={2} value={c.geo.entities.join("\n")} onChange={(e) => setGeo("entities", e.target.value.split("\n"))} /></Field>
                <div>
                  <p className="mb-1 text-sm font-medium">Sources and references</p>
                  <ul className="space-y-2">
                    {c.geo.sources.map((s, i) => (
                      <li key={i} className="grid gap-1 rounded border border-line p-2">
                        <Input aria-label={`Source ${i + 1} title`} value={s.title} placeholder="Title" onChange={(e) => setGeo("sources", c.geo.sources.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)))} />
                        <Input aria-label={`Source ${i + 1} address`} value={s.url} placeholder="https://" onChange={(e) => setGeo("sources", c.geo.sources.map((x, j) => (j === i ? { ...x, url: e.target.value } : x)))} />
                        <Button size="sm" variant="quiet" onClick={() => setGeo("sources", c.geo.sources.filter((_, j) => j !== i))}>Remove</Button>
                      </li>
                    ))}
                  </ul>
                  <Button size="sm" variant="secondary" className="mt-2" onClick={() => setGeo("sources", [...c.geo.sources, { title: "", url: "" }])}>Add source</Button>
                  <p className="mt-1 text-xs text-muted">Sources need a title and an https:// address to be kept.</p>
                </div>
                <Field label="Facts last checked" optional><Input type="date" value={c.geo.verifiedAt ?? ""} onChange={(e) => setGeo("verifiedAt", e.target.value || null)} /></Field>
              </div>
            )}

            {panel === "history" && (
              <div className="rounded border border-line bg-white p-4">
                <p className="text-xs text-muted">Saved versions (autosaves aren&apos;t listed; Save version, publishing and scheduling are). Restoring copies a version into the editor as a new version; nothing is replaced.</p>
                <ul className="mt-3 divide-y divide-line text-sm">
                  {props.revisions.length === 0 && <li className="py-3 text-muted">No saved versions yet.</li>}
                  {props.revisions.map((r) => (
                    <li key={r.id} className="flex items-start justify-between gap-2 py-2">
                      <span className="min-w-0"><span className="block font-medium">Version {r.version}: {r.note ?? "Saved"}</span><span className="block text-xs text-muted">{uae(r.createdAt)}, {r.changedBy}</span><span className="block truncate text-xs text-muted">{r.title}</span></span>
                      <Button size="sm" variant="quiet" busy={busy === r.id} onClick={() => void act(r.id, { op: "restore", revisionId: r.id }, `Version ${r.version} restored.`, () => location.reload())}>Restore</Button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </aside>
        )}
      </div>

      <MediaPicker open={dialog === "image"} onClose={() => setDialog(null)} onPick={(m) => { addMedia(m); insert(() => ({ text: imageLine(m), block: true })); setDialog(null); }} />
      <MediaPicker open={dialog === "gallery"} title="Add an image to a gallery" onClose={() => setDialog(null)} onPick={(m) => { addMedia(m); insert(() => ({ text: `:::gallery\n${imageLine(m)}\n:::`, block: true })); setDialog(null); toast({ title: "Gallery started. Add more image lines inside it." }); }} />
      <MediaPicker open={dialog === "cover"} title="Choose the featured image" onClose={() => setDialog(null)} onPick={(m) => { addMedia(m); set("cover", m.id); setDialog(null); }} />
      <MediaPicker open={dialog === "og"} title="Choose the share image" onClose={() => setDialog(null)} onPick={(m) => { addMedia(m); setSeo("ogImage", m.id); setDialog(null); }} />
      {dialog === "link" && <LinkPicker open selected={selection} targets={targets} onClose={() => setDialog(null)} onPick={(text, href) => { insert(() => ({ text: `[${text}](${href})` })); setDialog(null); }} />}
      <CtaPicker open={dialog === "cta"} onClose={() => setDialog(null)} onPick={(k) => { insert(() => ({ text: `:::cta ${k}`, block: true })); setDialog(null); }} />
      <Dialog open={dialog === "video"} onClose={() => setDialog(null)} title="Add a video" description="YouTube and Vimeo only. The video loads from them only when a reader presses play." footer={<><Button variant="quiet" onClick={() => setDialog(null)}>Cancel</Button><Button disabled={!/^https:\/\/(www\.|m\.)?(youtube\.com|youtu\.be|vimeo\.com|player\.vimeo\.com)\//.test(video.url)} onClick={() => { insert(() => ({ text: `!video(${video.url.trim()}${video.caption ? ` "${video.caption.replace(/"/g, "'")}"` : ""})`, block: true })); setDialog(null); }}>Add video</Button></>}>
        <div className="space-y-3"><Field label="Video address"><Input value={video.url} onChange={(e) => setVideo({ ...video, url: e.target.value })} placeholder="https://www.youtube.com/watch?v=…" /></Field><Field label="Caption" optional><Input value={video.caption} onChange={(e) => setVideo({ ...video, caption: e.target.value })} /></Field></div>
      </Dialog>
      <Dialog open={dialog === "schedule"} onClose={() => setDialog(null)} title="Schedule publication" description="The article goes live at this time, UAE time (GMT+4). The server publishes it; you don't need to keep this page open." footer={<><Button variant="quiet" onClick={() => setDialog(null)}>Cancel</Button><Button busy={busy === "sched"} disabled={!uaeLocalToIso(when) || problems.length > 0} onClick={() => void act("sched", { op: "schedule", at: uaeLocalToIso(when) }, `Scheduled for ${when.replace("T", " ")} UAE.`).then((ok) => ok && setDialog(null))}>Schedule</Button></>}>
        <Field label="Date and time (UAE)"><input type="datetime-local" className={field} value={when} onChange={(e) => setWhen(e.target.value)} /></Field>
        {problems.length > 0 && <Notice tone="warn" className="mt-3">{problems.join(" ")}</Notice>}
      </Dialog>
      <Dialog open={dialog === "device"} onClose={() => setDialog(null)} title="Preview" size="lg" description="The article as readers will see it, with the last saved changes.">
        <div className="mb-3 flex flex-wrap items-center gap-2" role="group" aria-label="Device">
          {([["desktop", "Desktop"], ["tablet", "Tablet"], ["mobile", "Mobile"]] as const).map(([k, l]) => <Button key={k} size="sm" variant={device === k ? "primary" : "secondary"} aria-pressed={device === k} onClick={() => setDevice(k)}>{l}</Button>)}
          <a href={`/admin/blog-preview/${meta.id}`} target="_blank" rel="noopener" className="ml-auto text-sm font-medium text-brand-green hover:underline">Open in a new tab</a>
        </div>
        <div className="overflow-auto rounded border border-line bg-surface p-2">
          {dialog === "device" && (() => {
            const w = device === "desktop" ? 1280 : device === "tablet" ? 820 : 390;
            const k = device === "desktop" ? 0.55 : device === "tablet" ? 0.84 : 1;
            return (
              <div className="mx-auto overflow-hidden bg-white shadow-sm" style={{ width: w * k, height: 1500 * k }}>
                <iframe key={`${device}-${meta.version}`} title={`Article preview, ${device} width`} src={`/admin/blog-preview/${meta.id}`} className="block origin-top-left border-0" style={{ width: w, height: 1500, transform: `scale(${k})` }} />
              </div>
            );
          })()}
        </div>
      </Dialog>
      <ConfirmDialog open={dialog === "delete"} title="Delete this article for good?" confirmLabel="Delete article" busy={busy === "del"} confirmDisabled={confirmSlug !== meta.liveSlug} onCancel={() => setDialog(null)} onConfirm={() => void act("del", { op: "delete", confirm: confirmSlug }, "Article deleted.", () => router.push("/admin/blog/articles"))}>
        <p className="text-sm">This removes the article and every saved version. It can&apos;t be undone. To keep it without showing it, archive it instead.</p>
        <label htmlFor="del-slug" className="mt-3 block text-sm font-medium">Type <code className="rounded bg-surface px-1">{meta.liveSlug}</code> to confirm</label>
        <Input id="del-slug" className="mt-1" value={confirmSlug} onChange={(e) => setConfirmSlug(e.target.value)} autoComplete="off" />
      </ConfirmDialog>
      {meta.publishedAt && <p className="mt-6 text-xs text-muted">First published {dateText(meta.publishedAt)}.</p>}
    </div>
  );
}
