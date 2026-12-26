"use client";
// Central SEO editor for one page (C-142): every field with the page's current value as its placeholder, a
// search result preview and a share card preview. Nothing changes until "Save SEO settings". Length hints are
// display guidance (where results usually cut text), not ranking rules.
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, Choice, Field, Input, Notice, Textarea, useToast } from "@/components/ui";
import type { Override } from "@/lib/seo/overrides";
import { seoPost } from "./post";

type Seen = { title: string | null; description: string | null; canonical: string | null; robots: string; ogTitle: string | null; ogDescription: string | null; ogImage: string | null } | null;

export function MetaEditor({ path, source, fields: initial, notes: initialNotes, version, seen, articleId, site }: { path: string; source: "article" | "override"; fields: Override; notes: string; version?: number; seen: Seen; articleId?: string; site: string }) {
  const router = useRouter();
  const { toast } = useToast();
  const [f, setF] = useState(initial);
  const [notes, setNotes] = useState(initialNotes);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const set = <K extends keyof Override>(k: K, v: Override[K]) => setF((x) => ({ ...x, [k]: v }));
  const dirty = JSON.stringify(f) !== JSON.stringify(initial) || notes !== initialNotes;
  const title = f.title || seen?.title || "";
  const desc = f.description || seen?.description || "";
  const ogTitle = f.ogTitle || f.title || seen?.ogTitle || title;
  const ogDesc = f.ogDescription || f.description || seen?.ogDescription || desc;
  const ogImage = f.ogImage || seen?.ogImage || "";
  const article = source === "article";
  const len = (n: number, lo: number, hi: number) => `${n} characters. Results usually show about ${lo} to ${hi}.`;
  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_24rem]">
      <div className="space-y-4">
        {article && <Notice tone="info">These are this article&apos;s own SEO fields: the Blog editor shows the same values, and saving here updates both the published article and any unpublished changes. The share image is chosen in the <a className="font-medium underline" href={`/admin/blog/articles/${articleId}`}>Blog editor</a>.</Notice>}
        {err && <Notice tone="error">{err}</Notice>}
        <section className="space-y-3 rounded border border-line bg-white p-4">
          <h2 className="text-sm font-semibold">Search results</h2>
          <Field label="SEO title" hint={`${len(title.length, 50, 60)} Empty keeps the page's own title.`}><Input value={f.title} maxLength={70} placeholder={seen?.title ?? ""} onChange={(e) => set("title", e.target.value)} /></Field>
          <Field label="Meta description" hint={`${len(desc.length, 120, 160)} Empty keeps the page's own.`}><Textarea rows={3} value={f.description} maxLength={200} placeholder={seen?.description ?? ""} onChange={(e) => set("description", e.target.value)} /></Field>
          <Field label="Canonical URL" optional hint="Only if another address should be indexed instead. A path on this site or a full https:// address."><Input value={f.canonical} maxLength={300} placeholder={seen?.canonical ?? `${site}${path}`} onChange={(e) => set("canonical", e.target.value)} /></Field>
          <Choice label="Keep out of search results (noindex)" description="Overrides can only hide a page. A page that is already hidden (drafts, legal pages awaiting review) can't be made indexable from here." checked={f.noindex} onChange={(e) => set("noindex", e.target.checked)} />
          {!article && <Choice label="Don't follow this page's links (nofollow)" checked={f.nofollow} onChange={(e) => set("nofollow", e.target.checked)} />}
          {seen && <p className="text-xs text-muted">Robots on the page now: {seen.robots || "index, follow"}</p>}
        </section>
        <section className="space-y-3 rounded border border-line bg-white p-4">
          <h2 className="text-sm font-semibold">Sharing</h2>
          <Field label="Open Graph title" optional><Input value={f.ogTitle} maxLength={100} placeholder={seen?.ogTitle ?? ""} onChange={(e) => set("ogTitle", e.target.value)} /></Field>
          <Field label="Open Graph description" optional><Textarea rows={2} value={f.ogDescription} maxLength={200} placeholder={seen?.ogDescription ?? ""} onChange={(e) => set("ogDescription", e.target.value)} /></Field>
          {!article && <>
            <Field label="Open Graph image" optional hint="A Blog media address (/blog/media/…), a /brand/ file, or https://uaegtm.com/…. 1200×630 works best."><Input value={f.ogImage} maxLength={300} placeholder={seen?.ogImage ?? ""} onChange={(e) => set("ogImage", e.target.value)} /></Field>
            <Field label="X card title" optional hint="Empty uses the Open Graph title."><Input value={f.twitterTitle} maxLength={100} onChange={(e) => set("twitterTitle", e.target.value)} /></Field>
            <Field label="X card description" optional><Textarea rows={2} value={f.twitterDescription} maxLength={200} onChange={(e) => set("twitterDescription", e.target.value)} /></Field>
            <Field label="X card image" optional><Input value={f.twitterImage} maxLength={300} onChange={(e) => set("twitterImage", e.target.value)} /></Field>
          </>}
        </section>
        <section className="space-y-3 rounded border border-line bg-white p-4">
          <h2 className="text-sm font-semibold">Keywords and notes</h2>
          <Field label="Focus keyword" optional><Input value={f.focus} maxLength={80} onChange={(e) => set("focus", e.target.value)} /></Field>
          <Field label="Secondary keywords" optional hint="One per line."><Textarea rows={2} value={f.secondary.join("\n")} onChange={(e) => set("secondary", e.target.value.split("\n"))} /></Field>
          {!article && <Field label="Internal notes" optional hint="For the team only; never shown on the site."><Textarea rows={3} value={notes} maxLength={2000} onChange={(e) => setNotes(e.target.value)} /></Field>}
        </section>
        <div className="flex items-center gap-3">
          <Button busy={busy} disabled={!dirty} onClick={async () => {
            setBusy(true); setErr(null);
            const r = await seoPost({ op: "meta.save", path, fields: { ...f, secondary: f.secondary.filter(Boolean) }, notes, version });
            setBusy(false);
            if (!r.ok) return setErr(r.error);
            toast({ title: "SEO settings saved. The live page shows them within a few seconds." });
            router.refresh();
          }}>Save SEO settings</Button>
          {dirty && <span className="text-sm text-muted">Unsaved changes</span>}
        </div>
      </div>
      <aside className="space-y-4" aria-label="Previews">
        <section className="rounded border border-line bg-white p-4">
          <h2 className="mb-2 text-xs font-semibold text-muted">Search result preview</h2>
          <p className="truncate text-xs text-[#202124]">{site.replace(/^https?:\/\//, "")}{path === "/" ? "" : path.replace(/\//g, " › ")}</p>
          <p className="mt-1 line-clamp-2 text-[18px] leading-6 text-[#1a0dab]">{title || "No title"}</p>
          <p className="mt-1 line-clamp-2 text-[13px] leading-5 text-[#4d5156]">{desc || "No description: search engines would write their own snippet."}</p>
          <p className="mt-3 text-xs text-muted">An approximation. Search engines may show different text.</p>
        </section>
        <section className="overflow-hidden rounded border border-line bg-white">
          <h2 className="px-4 pt-3 text-xs font-semibold text-muted">Share card preview</h2>
          <div className="m-4 overflow-hidden rounded border border-line">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {ogImage ? <img src={ogImage.replace(/^https:\/\/(www\.)?uaegtm\.com/, "")} alt="" className="aspect-[1200/630] w-full bg-surface object-cover" /> : <div className="flex aspect-[1200/630] items-center justify-center bg-surface text-xs text-muted">No share image</div>}
            <div className="bg-surface px-3 py-2"><p className="text-[11px] uppercase text-muted">uaegtm.com</p><p className="line-clamp-1 text-sm font-semibold">{ogTitle || "No title"}</p><p className="line-clamp-2 text-xs text-muted">{ogDesc}</p></div>
          </div>
        </section>
      </aside>
    </div>
  );
}
