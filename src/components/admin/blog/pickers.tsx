"use client";
// Pickers for the Blog editor (C-141): images from the media library (or a new upload), links to live UAEGTM
// pages and published articles, and UAEGTM product boxes. Each one inserts plain article text the writer can see.
import { useEffect, useMemo, useState } from "react";
import { Button, Dialog, Field, Input, Notice } from "@/components/ui";
import { CTAS } from "@/lib/blog/ctas";
import type { Media } from "@/lib/blog/service";
import { blogPost, uploadImage } from "./post";

export const ADMIN_MEDIA = "/api/admin/blog/media";
export const thumb = (m: Pick<Media, "id" | "version">) => `${ADMIN_MEDIA}/${m.id}?v=${m.version}`;

export function MediaPicker({ open, onClose, onPick, title = "Choose an image" }: { open: boolean; onClose: () => void; onPick: (m: Media) => void; title?: string }) {
  const [q, setQ] = useState("");
  const [items, setItems] = useState<Media[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [alt, setAlt] = useState("");
  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => {
      void blogPost({ op: "media.list", q, page: 1 }).then((r) => (r.ok ? setItems(r.data.items as Media[]) : setErr(r.error)));
    }, 200);
    return () => clearTimeout(t);
  }, [open, q]);
  const upload = async (f: File | undefined) => {
    if (!f) return;
    setBusy(true);
    setErr(null);
    const r = await uploadImage(f, { alt });
    setBusy(false);
    if (!r.ok) return setErr(r.error);
    onPick(r.data.media as Media);
    setAlt("");
  };
  return (
    <Dialog open={open} onClose={onClose} title={title} size="lg">
      <div className="space-y-4">
        <div className="grid gap-3 rounded border border-line bg-surface p-3 sm:grid-cols-[1fr_auto] sm:items-end">
          <Field label="Alt text for a new upload" hint="Describe what the image shows, for people who can't see it.">
            <Input value={alt} onChange={(e) => setAlt(e.target.value)} maxLength={200} />
          </Field>
          <label className="inline-flex h-9 cursor-pointer items-center rounded bg-brand-green px-3.5 text-sm font-medium text-white hover:bg-brand-green-hover">
            {busy ? "Uploading…" : "Upload image"}
            <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" className="sr-only" disabled={busy} onChange={(e) => void upload(e.target.files?.[0])} />
          </label>
        </div>
        {err && <Notice tone="error">{err}</Notice>}
        <Field label="Search the library"><Input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="File name, alt text or title" /></Field>
        {items.length === 0 ? <p className="py-6 text-center text-sm text-muted">{q ? "No images match." : "No images yet. Upload the first one above."}</p> : (
          <ul className="grid max-h-[50vh] grid-cols-2 gap-3 overflow-y-auto sm:grid-cols-4">
            {items.map((m) => (
              <li key={m.id}>
                <button type="button" onClick={() => onPick(m)} className="group block w-full rounded border border-line text-left hover:border-brand-green focus-visible:outline-2 focus-visible:outline-brand-green">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={thumb(m)} alt="" width={m.width} height={m.height} loading="lazy" className="aspect-[4/3] w-full rounded-t bg-surface object-cover" />
                  <span className="block truncate px-2 py-1.5 text-xs">{m.filename}</span>
                  {!m.alt && <span className="block px-2 pb-1.5 text-xs text-warn">No alt text</span>}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Dialog>
  );
}

export type LinkTarget = { label: string; href: string; kind: "page" | "article" };
export function LinkPicker({ open, onClose, onPick, targets, selected }: { open: boolean; onClose: () => void; onPick: (text: string, href: string) => void; targets: LinkTarget[]; selected: string }) {
  const [q, setQ] = useState("");
  const [text, setText] = useState(selected);
  const [url, setUrl] = useState("");
  const shown = useMemo(() => {
    const t = q.toLowerCase();
    return targets.filter((x) => !t || x.label.toLowerCase().includes(t) || x.href.includes(t)).slice(0, 40);
  }, [q, targets]);
  const external = /^https:\/\/\S+\.\S+/.test(url);
  return (
    <Dialog open={open} onClose={onClose} title="Insert a link" size="md" footer={<><Button variant="quiet" onClick={onClose}>Cancel</Button><Button disabled={!external || !text.trim()} onClick={() => onPick(text.trim(), url.trim())}>Insert outside link</Button></>}>
      <div className="space-y-4">
        <Field label="Link text"><Input value={text} onChange={(e) => setText(e.target.value)} /></Field>
        <Field label="Find a UAEGTM page or published article"><Input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Pricing, Opportunity Finder, an article title…" /></Field>
        <ul className="max-h-60 divide-y divide-line overflow-y-auto rounded border border-line">
          {shown.map((x) => (
            <li key={x.href}>
              <button type="button" disabled={!text.trim()} onClick={() => onPick(text.trim(), x.href)} className="flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm hover:bg-surface disabled:opacity-50">
                <span className="min-w-0"><span className="block truncate font-medium">{x.label}</span><span className="block truncate text-xs text-muted">{x.href}</span></span>
                <span className="text-xs text-muted">{x.kind === "article" ? "Article" : "Page"}</span>
              </button>
            </li>
          ))}
          {shown.length === 0 && <li className="px-3 py-4 text-sm text-muted">Nothing matches.</li>}
        </ul>
        <Field label="Or an outside address" hint="Starts with https://. Outside links open in a new tab."><Input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://" /></Field>
      </div>
    </Dialog>
  );
}

export function CtaPicker({ open, onClose, onPick }: { open: boolean; onClose: () => void; onPick: (key: string) => void }) {
  return (
    <Dialog open={open} onClose={onClose} title="Add a UAEGTM product box" description="Use one where it helps the reader's next step, not after every section." size="md">
      <ul className="space-y-2">
        {CTAS.map((c) => (
          <li key={c.key}>
            <button type="button" onClick={() => onPick(c.key)} className="block w-full rounded border border-line px-3 py-2.5 text-left hover:border-brand-green">
              <span className="block text-sm font-medium">{c.title}</span>
              <span className="block text-xs text-muted">Button: {c.label} → {c.href}</span>
            </button>
          </li>
        ))}
      </ul>
    </Dialog>
  );
}
