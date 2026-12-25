"use client";
// Admin → Help Center: category management, settings, and the small article-list actions (order, feature).
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, Choice, ConfirmDialog, Field, Input, Notice, Select, StatusBadge, Textarea, useToast } from "@/components/ui";
import { helpPost } from "./post";

type Cat = { id: string; slug: string; title: string; description: string; icon: string; visible: boolean; archivedAt: string | null; articles: number };

function useAct() {
  const router = useRouter();
  const { toast } = useToast();
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const act = async (key: string, body: Record<string, unknown>, ok?: string) => {
    setBusy(key);
    setMsg(null);
    const r = await helpPost(body);
    setBusy(null);
    if (!r.ok) setMsg({ tone: "error", text: r.error });
    else { if (ok) toast({ title: ok }); router.refresh(); }
    return r.ok;
  };
  return { busy, msg, act };
}

export function CategoryManager({ categories, icons }: { categories: Cat[]; icons: readonly string[] }) {
  const { busy, msg, act } = useAct();
  const [edit, setEdit] = useState<Partial<Cat> & { id?: string } | null>(null);
  const [remove, setRemove] = useState<Cat | null>(null);
  const [moveTo, setMoveTo] = useState("");
  const live = categories.filter((c) => !c.archivedAt);
  const order = (i: number, d: -1 | 1) => {
    const ids = live.map((c) => c.id);
    [ids[i], ids[i + d]] = [ids[i + d], ids[i]];
    void act(`o${i}`, { op: "reorder", kind: "categories", ids });
  };
  return (
    <div className="space-y-4">
      {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}
      <div className="flex justify-end"><Button onClick={() => setEdit({ title: "", slug: "", description: "", icon: "book", visible: true })}>New category</Button></div>
      <div className="relative overflow-x-auto rounded border border-line bg-white" tabIndex={0} role="region" aria-label="Categories">
        <table className="w-full min-w-[44rem] text-sm">
          <thead className="bg-surface text-left text-xs text-muted"><tr><th className="px-3 py-2">Order</th><th className="px-3 py-2">Category</th><th className="px-3 py-2">Icon</th><th className="px-3 py-2">Articles</th><th className="px-3 py-2">Status</th><th className="px-3 py-2"><span className="sr-only">Actions</span></th></tr></thead>
          <tbody>
            {categories.map((c) => {
              const i = live.indexOf(c);
              return (
                <tr key={c.id} className="border-t border-line align-top">
                  <td className="px-3 py-2 whitespace-nowrap">
                    {i >= 0 && <><button type="button" className="px-1 text-muted hover:text-ink disabled:opacity-30" aria-label={`Move ${c.title} up`} disabled={i === 0 || !!busy} onClick={() => order(i, -1)}>↑</button><button type="button" className="px-1 text-muted hover:text-ink disabled:opacity-30" aria-label={`Move ${c.title} down`} disabled={i === live.length - 1 || !!busy} onClick={() => order(i, 1)}>↓</button></>}
                  </td>
                  <td className="px-3 py-2"><p className="font-medium">{c.title}</p><p className="text-xs text-muted">/help/categories/{c.slug}</p><p className="mt-1 max-w-md text-xs text-muted">{c.description}</p></td>
                  <td className="px-3 py-2 text-xs">{c.icon}</td>
                  <td className="px-3 py-2 tabular-nums">{c.articles}</td>
                  <td className="px-3 py-2">{c.archivedAt ? <StatusBadge tone="neutral">Archived</StatusBadge> : c.visible ? <StatusBadge tone="ok">Visible</StatusBadge> : <StatusBadge tone="warn">Hidden</StatusBadge>}</td>
                  <td className="space-x-2 whitespace-nowrap px-3 py-2 text-right">
                    <Button size="sm" variant="quiet" onClick={() => setEdit(c)}>Edit</Button>
                    <Button size="sm" variant="quiet" busy={busy === `a${c.id}`} onClick={() => void act(`a${c.id}`, { op: "category.archive", id: c.id, archived: !c.archivedAt }, c.archivedAt ? "Category restored." : "Category archived: it and its articles are hidden from the public.")}>{c.archivedAt ? "Restore" : "Archive"}</Button>
                    <Button size="sm" variant="danger" onClick={() => setRemove(c)}>Delete</Button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <ConfirmDialog open={!!edit} title={edit?.id ? "Edit category" : "New category"} tone="primary" confirmLabel="Save category" busy={busy === "save"} onCancel={() => setEdit(null)} onConfirm={async () => { if (await act("save", { op: "category.save", id: edit?.id, category: edit }, "Category saved.")) setEdit(null); }}>
        {edit && (
          <div className="space-y-3">
            <Field label="Title" required><Input value={edit.title ?? ""} maxLength={80} onChange={(e) => setEdit({ ...edit, title: e.target.value })} /></Field>
            <Field label="Slug" hint="Leave empty to build it from the title."><Input value={edit.slug ?? ""} maxLength={80} onChange={(e) => setEdit({ ...edit, slug: e.target.value.toLowerCase() })} /></Field>
            <Field label="Description"><Textarea rows={2} maxLength={300} value={edit.description ?? ""} onChange={(e) => setEdit({ ...edit, description: e.target.value })} /></Field>
            <Field label="Icon"><Select value={edit.icon ?? "book"} onChange={(e) => setEdit({ ...edit, icon: e.target.value })}>{icons.map((i) => <option key={i} value={i}>{i}</option>)}</Select></Field>
            <Choice label="Visible on the Help Center" checked={edit.visible !== false} onChange={(e) => setEdit({ ...edit, visible: e.target.checked })} />
          </div>
        )}
      </ConfirmDialog>

      <ConfirmDialog open={!!remove} title={`Delete ${remove?.title ?? "category"}?`} confirmLabel={remove?.articles ? "Move articles" : "Delete category"} busy={busy === "del"} confirmDisabled={!!remove?.articles && !moveTo} onCancel={() => { setRemove(null); setMoveTo(""); }} onConfirm={async () => {
        if (!remove) return;
        if (remove.articles) { if (await act("del", { op: "category.move", id: remove.id, to: moveTo }, "Articles moved. You can delete the empty category now.")) { setRemove(null); setMoveTo(""); } return; }
        if (await act("del", { op: "category.delete", id: remove.id }, "Category deleted.")) setRemove(null);
      }}>
        {remove?.articles ? (
          <div className="space-y-3 text-sm">
            <p>This category still has {remove.articles} {remove.articles === 1 ? "article" : "articles"}, so it can&apos;t be deleted. Move them to another category first, or archive this one instead.</p>
            <Field label="Move the articles to"><Select value={moveTo} onChange={(e) => setMoveTo(e.target.value)}><option value="">Choose a category</option>{categories.filter((c) => c.id !== remove.id).map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}</Select></Field>
          </div>
        ) : <p className="text-sm">The empty category is deleted for good.</p>}
      </ConfirmDialog>
    </div>
  );
}

export type SettingsValue = { enabled: boolean; public: boolean; title: string; description: string; searchPlaceholder: string; featured: string[]; categoryOrder: "position" | "title"; supportHref: string; indexing: boolean; seoTitle: string; seoDescription: string };

export function HelpSettingsForm({ initial, slugs }: { initial: SettingsValue; slugs: string[] }) {
  const { busy, msg, act } = useAct();
  const [s, setS] = useState(initial);
  const set = <K extends keyof SettingsValue>(k: K, v: SettingsValue[K]) => setS((p) => ({ ...p, [k]: v }));
  return (
    <form className="max-w-3xl space-y-4" onSubmit={(e) => { e.preventDefault(); void act("save", { op: "settings", settings: s }, "Settings saved."); }}>
      {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}
      <div className="space-y-3 rounded border border-line bg-white p-4">
        <p className="text-sm font-semibold">Visibility</p>
        <Choice label="Help Center switched on" description="Off: every public Help Center page, search and vote answers “not found”." checked={s.enabled} onChange={(e) => set("enabled", e.target.checked)} />
        <Choice label="Public" description="Off: private. Only admins can preview articles here." checked={s.public} onChange={(e) => set("public", e.target.checked)} />
        <Choice label="Let search engines index it" description="Off: pages say noindex and leave the sitemap. Search results are never indexed." checked={s.indexing} onChange={(e) => set("indexing", e.target.checked)} />
      </div>
      <div className="space-y-3 rounded border border-line bg-white p-4">
        <p className="text-sm font-semibold">Home page</p>
        <Field label="Title"><Input value={s.title} maxLength={80} onChange={(e) => set("title", e.target.value)} /></Field>
        <Field label="Description"><Textarea rows={2} maxLength={240} value={s.description} onChange={(e) => set("description", e.target.value)} /></Field>
        <Field label="Search placeholder"><Input value={s.searchPlaceholder} maxLength={100} onChange={(e) => set("searchPlaceholder", e.target.value)} /></Field>
        <Field label="Featured articles" hint="Slugs in display order, comma-separated (up to 12). Empty: articles marked Featured."><Input list="help-slugs" value={s.featured.join(", ")} onChange={(e) => set("featured", e.target.value.split(",").map((x) => x.trim()).filter(Boolean))} /></Field>
        <datalist id="help-slugs">{slugs.map((x) => <option key={x} value={x} />)}</datalist>
        <Field label="Category order"><Select value={s.categoryOrder} onChange={(e) => set("categoryOrder", e.target.value as "position" | "title")}><option value="position">The order set in Categories</option><option value="title">Alphabetical</option></Select></Field>
        <Field label="Support link" hint="Where “Contact support” goes: a path such as /app/support, an https:// address or a mailto: link."><Input value={s.supportHref} maxLength={300} onChange={(e) => set("supportHref", e.target.value)} /></Field>
      </div>
      <div className="space-y-3 rounded border border-line bg-white p-4">
        <p className="text-sm font-semibold">Default SEO</p>
        <Field label={`Home page SEO title (${s.seoTitle.length}/70)`}><Input value={s.seoTitle} maxLength={70} onChange={(e) => set("seoTitle", e.target.value)} /></Field>
        <Field label={`Home page meta description (${s.seoDescription.length}/170)`}><Textarea rows={2} maxLength={170} value={s.seoDescription} onChange={(e) => set("seoDescription", e.target.value)} /></Field>
      </div>
      <div className="flex gap-2">
        <Button type="submit" busy={busy === "save"}>Save settings</Button>
        <Button variant="secondary" busy={busy === "reindex"} onClick={() => void act("reindex", { op: "reindex" }, "Search text and word counts rebuilt.")}>Rebuild search index</Button>
      </div>
    </form>
  );
}

/** Up/down and feature buttons on the article list (shown when the list is one category in display order). */
export function ArticleRowActions({ id, ids, featured }: { id: string; ids: string[] | null; featured: boolean }) {
  const { busy, act } = useAct();
  const i = ids?.indexOf(id) ?? -1;
  const move = (d: -1 | 1) => {
    if (!ids) return;
    const next = [...ids];
    [next[i], next[i + d]] = [next[i + d], next[i]];
    void act("o", { op: "reorder", kind: "articles", ids: next });
  };
  return (
    <span className="inline-flex items-center gap-1">
      {ids && <><button type="button" className="px-1 text-muted hover:text-ink disabled:opacity-30" aria-label="Move up" disabled={i <= 0 || !!busy} onClick={() => move(-1)}>↑</button><button type="button" className="px-1 text-muted hover:text-ink disabled:opacity-30" aria-label="Move down" disabled={i === ids.length - 1 || !!busy} onClick={() => move(1)}>↓</button></>}
      <button type="button" className="px-1 text-xs font-medium text-brand-green hover:underline disabled:opacity-50" disabled={!!busy} onClick={() => void act("f", { op: "feature", id, featured: !featured })}>{featured ? "Unfeature" : "Feature"}</button>
    </span>
  );
}
