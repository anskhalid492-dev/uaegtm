"use client";
// Admin → Blog: topics, tags, authors, the media library, redirects and settings (C-141). Each change goes to
// /api/admin/blog; the server validates it, refuses deletes that would break published articles, and audits it.
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, Choice, ConfirmDialog, Dialog, Field, Input, Notice, Select, StatusBadge, Textarea, useToast } from "@/components/ui";
import type { Author, Category, Media, Tag } from "@/lib/blog/service";
import { MediaPicker, thumb } from "./pickers";
import { blogPost, uploadImage } from "./post";

function useAct() {
  const router = useRouter();
  const { toast } = useToast();
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const act = async (key: string, body: Record<string, unknown>, ok?: string) => {
    setBusy(key);
    setMsg(null);
    const r = await blogPost(body);
    setBusy(null);
    if (!r.ok) setMsg(r.error);
    else { if (ok) toast({ title: ok }); router.refresh(); }
    return r;
  };
  return { busy, msg, setMsg, act };
}
const table = "relative overflow-x-auto rounded border border-line bg-white";
const th = "px-3 py-2";

// ---------------------------------------------------------------- topics

export function CategoryManager({ categories }: { categories: Category[] }) {
  const { busy, msg, act } = useAct();
  const [edit, setEdit] = useState<Partial<Category> | null>(null);
  const [remove, setRemove] = useState<Category | null>(null);
  const order = (i: number, d: -1 | 1) => {
    const ids = categories.map((c) => c.id);
    [ids[i], ids[i + d]] = [ids[i + d], ids[i]];
    void act(`o${i}`, { op: "category.reorder", ids });
  };
  return (
    <div className="space-y-4">
      {msg && <Notice tone="error">{msg}</Notice>}
      <div className="flex items-center justify-between gap-3"><p className="text-sm text-muted">Topics appear in the Blog&apos;s topic bar, in this order, once they have a published article. Hidden topics keep their articles but have no page.</p><Button onClick={() => setEdit({ title: "", slug: "", description: "", visible: true })}>New topic</Button></div>
      <div className={table} tabIndex={0} role="region" aria-label="Topics">
        <table className="w-full min-w-[44rem] text-sm">
          <thead className="bg-surface text-left text-xs text-muted"><tr><th className={th}>Order</th><th className={th}>Topic</th><th className={th}>Published articles</th><th className={th}>Status</th><th className={th}><span className="sr-only">Actions</span></th></tr></thead>
          <tbody>
            {categories.map((c, i) => (
              <tr key={c.id} className="border-t border-line align-top">
                <td className="whitespace-nowrap px-3 py-2">
                  <button type="button" className="px-1 text-muted hover:text-ink disabled:opacity-30" aria-label={`Move ${c.title} up`} disabled={i === 0 || !!busy} onClick={() => order(i, -1)}>↑</button>
                  <button type="button" className="px-1 text-muted hover:text-ink disabled:opacity-30" aria-label={`Move ${c.title} down`} disabled={i === categories.length - 1 || !!busy} onClick={() => order(i, 1)}>↓</button>
                </td>
                <td className="px-3 py-2"><p className="font-medium">{c.title}</p><p className="text-xs text-muted">/blog/category/{c.slug}</p>{c.description && <p className="mt-1 max-w-md text-xs text-muted">{c.description}</p>}</td>
                <td className="px-3 py-2 tabular-nums">{c.articles}</td>
                <td className="px-3 py-2">{c.visible ? <StatusBadge tone="ok">Visible</StatusBadge> : <StatusBadge tone="warn">Hidden</StatusBadge>}</td>
                <td className="space-x-1 whitespace-nowrap px-3 py-2 text-right">
                  <Button size="sm" variant="quiet" onClick={() => setEdit(c)}>Edit</Button>
                  <Button size="sm" variant="quiet" busy={busy === `v${c.id}`} onClick={() => void act(`v${c.id}`, { op: "category.save", id: c.id, category: { ...c, visible: !c.visible } }, c.visible ? "Topic hidden." : "Topic shown.")}>{c.visible ? "Hide" : "Show"}</Button>
                  <Button size="sm" variant="danger" onClick={() => setRemove(c)}>Delete</Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Dialog open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? "Edit topic" : "New topic"} size="md" footer={<><Button variant="quiet" onClick={() => setEdit(null)}>Cancel</Button><Button busy={busy === "save"} onClick={() => void act("save", { op: "category.save", id: edit?.id, category: edit }, "Topic saved.").then((r) => r.ok && setEdit(null))}>Save topic</Button></>}>
        {edit && (
          <div className="space-y-3">
            <Field label="Name"><Input value={edit.title ?? ""} maxLength={80} onChange={(e) => setEdit({ ...edit, title: e.target.value })} /></Field>
            <Field label="Slug" hint="Leave empty to make one from the name. Changing it changes the topic's address."><Input value={edit.slug ?? ""} maxLength={80} onChange={(e) => setEdit({ ...edit, slug: e.target.value })} /></Field>
            <Field label="Description" optional hint="Shown at the top of the topic page."><Textarea rows={2} value={edit.description ?? ""} maxLength={300} onChange={(e) => setEdit({ ...edit, description: e.target.value })} /></Field>
            <Field label="SEO title" optional><Input value={edit.seoTitle ?? ""} maxLength={70} onChange={(e) => setEdit({ ...edit, seoTitle: e.target.value })} /></Field>
            <Field label="Meta description" optional><Textarea rows={2} value={edit.metaDescription ?? ""} maxLength={170} onChange={(e) => setEdit({ ...edit, metaDescription: e.target.value })} /></Field>
            <Choice label="Visible on the Blog" checked={edit.visible !== false} onChange={(e) => setEdit({ ...edit, visible: e.target.checked })} />
          </div>
        )}
      </Dialog>
      <ConfirmDialog open={!!remove} title={`Delete ${remove?.title ?? "topic"}?`} confirmLabel="Delete topic" busy={busy === "del"} onCancel={() => setRemove(null)} onConfirm={() => void act("del", { op: "category.delete", id: remove?.id }, "Topic deleted.").then(() => setRemove(null))}>
        <p className="text-sm">Only a topic no article uses can be deleted. If articles use it, move them first or hide the topic instead.</p>
      </ConfirmDialog>
    </div>
  );
}

// ---------------------------------------------------------------- tags

export function TagManager({ tags, min }: { tags: Tag[]; min: number }) {
  const { busy, msg, act } = useAct();
  const [edit, setEdit] = useState<Partial<Tag> | null>(null);
  const [remove, setRemove] = useState<Tag | null>(null);
  const [q, setQ] = useState("");
  const shown = tags.filter((t) => !q || t.name.toLowerCase().includes(q.toLowerCase()));
  return (
    <div className="space-y-4">
      {msg && <Notice tone="error">{msg}</Notice>}
      <p className="text-sm text-muted">Tags connect related articles. A tag gets its own public page only when you switch its archive page on and it has at least {min} published articles, so the Blog never grows thin tag pages.</p>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <Field label="Search tags" className="w-full max-w-xs"><Input type="search" value={q} onChange={(e) => setQ(e.target.value)} /></Field>
        <Button onClick={() => setEdit({ name: "", slug: "", description: "", archive: false })}>New tag</Button>
      </div>
      <div className={table} tabIndex={0} role="region" aria-label="Tags">
        <table className="w-full min-w-[40rem] text-sm">
          <thead className="bg-surface text-left text-xs text-muted"><tr><th className={th}>Tag</th><th className={th}>Published articles</th><th className={th}>Archive page</th><th className={th}><span className="sr-only">Actions</span></th></tr></thead>
          <tbody>
            {shown.length === 0 && <tr><td colSpan={4} className="px-3 py-8 text-center text-muted">{tags.length ? "No tags match." : "No tags yet. Add them here or from the article editor."}</td></tr>}
            {shown.map((t) => (
              <tr key={t.id} className="border-t border-line align-top">
                <td className="px-3 py-2"><p className="font-medium">{t.name}</p><p className="text-xs text-muted">{t.slug}</p></td>
                <td className="px-3 py-2 tabular-nums">{t.articles}</td>
                <td className="px-3 py-2">{t.archive ? (t.articles >= min ? <StatusBadge tone="ok">Live at /blog/tag/{t.slug}</StatusBadge> : <StatusBadge tone="pending">On, needs {min - t.articles} more</StatusBadge>) : <StatusBadge tone="neutral">Off</StatusBadge>}</td>
                <td className="space-x-1 whitespace-nowrap px-3 py-2 text-right"><Button size="sm" variant="quiet" onClick={() => setEdit(t)}>Edit</Button><Button size="sm" variant="danger" onClick={() => setRemove(t)}>Delete</Button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Dialog open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? "Edit tag" : "New tag"} size="md" footer={<><Button variant="quiet" onClick={() => setEdit(null)}>Cancel</Button><Button busy={busy === "save"} onClick={() => void act("save", { op: "tag.save", id: edit?.id, tag: edit }, "Tag saved.").then((r) => r.ok && setEdit(null))}>Save tag</Button></>}>
        {edit && (
          <div className="space-y-3">
            <Field label="Name"><Input value={edit.name ?? ""} maxLength={40} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></Field>
            <Field label="Slug" hint="Leave empty to make one from the name."><Input value={edit.slug ?? ""} maxLength={60} onChange={(e) => setEdit({ ...edit, slug: e.target.value })} /></Field>
            <Field label="Description" optional hint="Shown at the top of the tag page."><Textarea rows={2} value={edit.description ?? ""} maxLength={300} onChange={(e) => setEdit({ ...edit, description: e.target.value })} /></Field>
            <Choice label="Archive page" description={`A public page listing the tag's articles, once it has ${min} or more.`} checked={!!edit.archive} onChange={(e) => setEdit({ ...edit, archive: e.target.checked })} />
          </div>
        )}
      </Dialog>
      <ConfirmDialog open={!!remove} title={`Delete the tag ${remove?.name ?? ""}?`} confirmLabel="Delete tag" busy={busy === "del"} onCancel={() => setRemove(null)} onConfirm={() => void act("del", { op: "tag.delete", id: remove?.id }, "Tag deleted and removed from its articles.").then(() => setRemove(null))}>
        <p className="text-sm">The tag is taken off every article that has it{remove?.articles ? ` (${remove.articles} published)` : ""}. Articles themselves don&apos;t change otherwise.</p>
      </ConfirmDialog>
    </div>
  );
}

// ---------------------------------------------------------------- authors

export function AuthorManager({ authors, photos, min }: { authors: Author[]; photos: Media[]; min: number }) {
  const { busy, msg, act } = useAct();
  const [edit, setEdit] = useState<(Partial<Author> & { linksText?: string }) | null>(null);
  const [remove, setRemove] = useState<Author | null>(null);
  const [pick, setPick] = useState(false);
  const [known, setKnown] = useState(() => new Map(photos.map((p) => [p.id, p])));
  const links = (t: string) => t.split("\n").map((l) => l.trim()).filter(Boolean).map((l) => { const [label, ...u] = l.split(/\s+/); return { label, url: u.join(" ") }; });
  return (
    <div className="space-y-4">
      {msg && <Notice tone="error">{msg}</Notice>}
      <div className="flex items-center justify-between gap-3"><p className="text-sm text-muted">Bylines and author boxes use these. Only state roles and links that are real. An author page appears once someone has {min} published articles.</p><Button onClick={() => setEdit({ name: "", slug: "", role: "", bio: "", photo: null, linksText: "" })}>New author</Button></div>
      <div className={table} tabIndex={0} role="region" aria-label="Authors">
        <table className="w-full min-w-[40rem] text-sm">
          <thead className="bg-surface text-left text-xs text-muted"><tr><th className={th}>Author</th><th className={th}>Published articles</th><th className={th}>Page</th><th className={th}><span className="sr-only">Actions</span></th></tr></thead>
          <tbody>
            {authors.map((a) => (
              <tr key={a.id} className="border-t border-line align-top">
                <td className="px-3 py-2"><div className="flex items-start gap-3">{a.photo && known.get(a.photo) ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={thumb(known.get(a.photo)!)} alt="" className="size-9 rounded-full object-cover" />
                ) : <span className="flex size-9 items-center justify-center rounded-full bg-surface text-xs font-semibold">{a.name.slice(0, 1)}</span>}<span><p className="font-medium">{a.name}</p>{a.role && <p className="text-xs text-muted">{a.role}</p>}<p className="max-w-md text-xs text-muted">{a.bio}</p></span></div></td>
                <td className="px-3 py-2 tabular-nums">{a.articles}</td>
                <td className="px-3 py-2 text-xs">{a.articles >= min ? `/blog/author/${a.slug}` : <span className="text-muted">Not yet</span>}</td>
                <td className="space-x-1 whitespace-nowrap px-3 py-2 text-right"><Button size="sm" variant="quiet" onClick={() => setEdit({ ...a, linksText: a.links.map((l) => `${l.label} ${l.url}`).join("\n") })}>Edit</Button><Button size="sm" variant="danger" onClick={() => setRemove(a)}>Delete</Button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Dialog open={!!edit && !pick} onClose={() => setEdit(null)} title={edit?.id ? "Edit author" : "New author"} size="md" footer={<><Button variant="quiet" onClick={() => setEdit(null)}>Cancel</Button><Button busy={busy === "save"} onClick={() => void act("save", { op: "author.save", id: edit?.id, author: { ...edit, links: links(edit?.linksText ?? "") } }, "Author saved.").then((r) => r.ok && setEdit(null))}>Save author</Button></>}>
        {edit && (
          <div className="space-y-3">
            <Field label="Name"><Input value={edit.name ?? ""} maxLength={80} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></Field>
            <Field label="Slug" hint="Leave empty to make one from the name."><Input value={edit.slug ?? ""} maxLength={80} onChange={(e) => setEdit({ ...edit, slug: e.target.value })} /></Field>
            <Field label="Role" optional hint="Only a role the person really holds."><Input value={edit.role ?? ""} maxLength={80} onChange={(e) => setEdit({ ...edit, role: e.target.value })} /></Field>
            <Field label="Short biography" optional><Textarea rows={3} value={edit.bio ?? ""} maxLength={600} onChange={(e) => setEdit({ ...edit, bio: e.target.value })} /></Field>
            <Field label="Links" optional hint="One per line: a label, a space, then an https:// address. For example: LinkedIn https://www.linkedin.com/in/…"><Textarea rows={2} value={edit.linksText ?? ""} onChange={(e) => setEdit({ ...edit, linksText: e.target.value })} /></Field>
            <div><p className="mb-1 text-sm font-medium">Photo <span className="font-normal text-muted">(optional)</span></p><div className="flex gap-2"><Button size="sm" variant="secondary" onClick={() => setPick(true)}>{edit.photo ? "Change photo" : "Choose photo"}</Button>{edit.photo && <Button size="sm" variant="quiet" onClick={() => setEdit({ ...edit, photo: null })}>Remove</Button>}</div></div>
          </div>
        )}
      </Dialog>
      <MediaPicker open={pick} title="Choose a profile photo" onClose={() => setPick(false)} onPick={(m) => { setKnown((k) => new Map(k).set(m.id, m)); setEdit((e) => (e ? { ...e, photo: m.id } : e)); setPick(false); }} />
      <ConfirmDialog open={!!remove} title={`Delete ${remove?.name ?? "author"}?`} confirmLabel="Delete author" busy={busy === "del"} onCancel={() => setRemove(null)} onConfirm={() => void act("del", { op: "author.delete", id: remove?.id }, "Author deleted.").then(() => setRemove(null))}>
        <p className="text-sm">Only an author no article names can be deleted. Change those bylines first.</p>
      </ConfirmDialog>
    </div>
  );
}

// ---------------------------------------------------------------- media

const kb = (n: number) => (n > 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.round(n / 1024)} KB`);
export function MediaLibrary({ items, total, page, q, type }: { items: Media[]; total: number; page: number; q: string; type: string }) {
  const { busy, msg, setMsg, act } = useAct();
  const router = useRouter();
  const { toast } = useToast();
  const [sel, setSel] = useState<Media | null>(null);
  const [usage, setUsage] = useState<{ articles: { id: string; title: string; slug: string; status: string }[]; authors: { id: string; name: string }[] } | null>(null);
  const [remove, setRemove] = useState(false);
  const [uploading, setUploading] = useState(false);
  const open = async (m: Media) => {
    setSel(m);
    setUsage(null);
    const r = await blogPost({ op: "media.usage", id: m.id });
    if (r.ok) setUsage(r.data as never);
  };
  const upload = async (files: FileList | null, replace?: string) => {
    const list = [...(files ?? [])].slice(0, replace ? 1 : 10);
    if (!list.length) return;
    setUploading(true);
    setMsg(null);
    for (const f of list) {
      const r = await uploadImage(f, replace ? { replace } : {});
      if (!r.ok) setMsg(`${f.name}: ${r.error}`);
    }
    setUploading(false);
    toast({ title: replace ? "Image replaced everywhere it's used." : "Uploaded. Add alt text to each new image." });
    setSel(null);
    router.refresh();
  };
  return (
    <div className="space-y-4">
      {msg && <Notice tone="error">{msg}</Notice>}
      <div className="flex flex-wrap items-end gap-3 rounded border border-line bg-white p-3">
        <form method="get" className="flex flex-wrap items-end gap-3" role="search" aria-label="Filter images">
          <Field label="Search"><Input name="q" type="search" defaultValue={q} placeholder="File name, alt text or title" /></Field>
          <Field label="Type"><Select name="type" defaultValue={type}><option value="">Any</option><option value="image/jpeg">JPEG</option><option value="image/png">PNG</option><option value="image/webp">WebP</option><option value="image/gif">GIF</option></Select></Field>
          <Button type="submit" variant="secondary">Apply</Button>
        </form>
        <label className="ml-auto inline-flex h-9 cursor-pointer items-center rounded bg-brand-green px-3.5 text-sm font-medium text-white hover:bg-brand-green-hover">
          {uploading ? "Uploading…" : "Upload images"}
          <input type="file" multiple accept="image/png,image/jpeg,image/webp,image/gif" className="sr-only" disabled={uploading} onChange={(e) => void upload(e.target.files)} />
        </label>
      </div>
      <p className="text-xs text-muted">PNG, JPEG, WebP or GIF, up to 5 MB and 12,000 pixels a side. SVG and other files are refused. Images are served at the size you upload, so export them at the width they&apos;ll be shown (about 1600 pixels for covers).</p>
      {items.length === 0 ? <p className="rounded border border-dashed border-line px-4 py-12 text-center text-sm text-muted">{q || type ? "No images match." : "No images yet. Upload the first ones above."}</p> : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {items.map((m) => (
            <li key={m.id}>
              <button type="button" onClick={() => void open(m)} className="block w-full rounded border border-line bg-white text-left hover:border-brand-green">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={thumb(m)} alt="" width={m.width} height={m.height} loading="lazy" className="aspect-[4/3] w-full rounded-t bg-surface object-cover" />
                <span className="block truncate px-2 pt-1.5 text-xs font-medium">{m.filename}</span>
                <span className="block px-2 pb-1.5 text-xs text-muted">{m.width}×{m.height}, {kb(m.bytes)}{!m.alt && <span className="text-warn">, no alt text</span>}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="flex justify-between text-sm text-muted"><span>{total} {total === 1 ? "image" : "images"}</span><span className="flex gap-3">{page > 1 && <a className="hover:underline" href={`?${new URLSearchParams({ q, type, page: String(page - 1) })}`}>Previous</a>}{page * 48 < total && <a className="hover:underline" href={`?${new URLSearchParams({ q, type, page: String(page + 1) })}`}>Next</a>}</span></div>

      <Dialog open={!!sel && !remove} onClose={() => setSel(null)} title={sel?.filename ?? "Image"} size="lg" footer={<><Button variant="danger" onClick={() => setRemove(true)} disabled={!usage || usage.articles.length + usage.authors.length > 0}>Delete</Button><span className="flex-1" /><Button variant="quiet" onClick={() => setSel(null)}>Close</Button><Button busy={busy === "upd"} onClick={() => void act("upd", { op: "media.update", id: sel?.id, media: sel }, "Image details saved.").then((r) => r.ok && setSel(null))}>Save details</Button></>}>
        {sel && (
          <div className="grid gap-4 md:grid-cols-[1fr_16rem]">
            <div>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={thumb(sel)} alt={sel.alt} className="max-h-[50vh] w-full rounded border border-line bg-surface object-contain" />
              <p className="mt-2 text-xs text-muted">{sel.width}×{sel.height}, {kb(sel.bytes)}, {sel.contentType.replace("image/", "").toUpperCase()}, version {sel.version}</p>
              <p className="mt-1 break-all text-xs text-muted">Article line: <code>![{sel.alt}](/blog/media/{sel.id})</code></p>
              <p className="mt-1 break-all text-xs text-muted">Public address: <code>/blog/media/{sel.id}</code></p>
            </div>
            <div className="space-y-3">
              <Field label="Alt text" hint="What the image shows, for people who can't see it."><Textarea rows={3} value={sel.alt} maxLength={200} onChange={(e) => setSel({ ...sel, alt: e.target.value })} /></Field>
              <Field label="Title" optional><Input value={sel.title} maxLength={120} onChange={(e) => setSel({ ...sel, title: e.target.value })} /></Field>
              <Field label="Caption" optional hint="Shown under the image unless the article line has its own."><Textarea rows={2} value={sel.caption} maxLength={300} onChange={(e) => setSel({ ...sel, caption: e.target.value })} /></Field>
              <label className="inline-flex h-8 cursor-pointer items-center rounded border border-line-strong px-2.5 text-sm font-medium hover:border-ink">
                Replace file
                <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" className="sr-only" onChange={(e) => void upload(e.target.files, sel.id)} />
              </label>
              <div>
                <p className="text-sm font-medium">Used in</p>
                {!usage ? <p className="text-xs text-muted">Checking…</p> : usage.articles.length + usage.authors.length === 0 ? <p className="text-xs text-muted">Not used anywhere. It can be deleted.</p> : (
                  <ul className="mt-1 space-y-1 text-xs">{usage.articles.map((a) => <li key={a.id}><a href={`/admin/blog/articles/${a.id}`} className="text-brand-green hover:underline">{a.title || a.slug}</a> <span className="text-muted">({a.status})</span></li>)}{usage.authors.map((a) => <li key={a.id}>{a.name}&apos;s photo</li>)}</ul>
                )}
              </div>
            </div>
          </div>
        )}
      </Dialog>
      <ConfirmDialog open={remove} title="Delete this image?" confirmLabel="Delete image" busy={busy === "del"} onCancel={() => setRemove(false)} onConfirm={() => void act("del", { op: "media.delete", id: sel?.id }, "Image deleted.").then(() => { setRemove(false); setSel(null); })}>
        <p className="text-sm">It isn&apos;t used by any article or author. The file is removed for good.</p>
      </ConfirmDialog>
    </div>
  );
}

// ---------------------------------------------------------------- redirects and settings

export function Redirects({ rows }: { rows: { slug: string; created_at: string; id: string; current: string; title: string }[] }) {
  const { busy, msg, act } = useAct();
  return (
    <section aria-labelledby="redir-title" className="space-y-3">
      <h2 id="redir-title" className="text-base font-semibold">Redirects from old addresses</h2>
      <p className="text-sm text-muted">Made automatically when a published article&apos;s slug changes. Each old address goes straight to the article&apos;s current one (no chains), and only while the article is published.</p>
      {msg && <Notice tone="error">{msg}</Notice>}
      <div className={table} tabIndex={0} role="region" aria-label="Redirects">
        <table className="w-full min-w-[40rem] text-sm">
          <thead className="bg-surface text-left text-xs text-muted"><tr><th className={th}>Old address</th><th className={th}>Goes to</th><th className={th}>Since</th><th className={th}><span className="sr-only">Actions</span></th></tr></thead>
          <tbody>
            {rows.length === 0 && <tr><td colSpan={4} className="px-3 py-6 text-center text-muted">No redirects yet.</td></tr>}
            {rows.map((r) => (
              <tr key={r.slug} className="border-t border-line">
                <td className="px-3 py-2 font-mono text-xs">/blog/{r.slug}</td>
                <td className="px-3 py-2"><a href={`/admin/blog/articles/${r.id}`} className="hover:underline">/blog/{r.current}</a></td>
                <td className="px-3 py-2 text-xs text-muted">{new Date(r.created_at).toLocaleDateString("en-GB", { timeZone: "Asia/Dubai" })}</td>
                <td className="px-3 py-2 text-right"><Button size="sm" variant="quiet" busy={busy === r.slug} onClick={() => void act(r.slug, { op: "redirect.delete", slug: r.slug }, "Redirect removed.")}>Remove</Button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export function BlogSettingsForm({ open: initialOpen, indexing: initialIndexing }: { open: boolean; indexing: boolean }) {
  const { busy, msg, act } = useAct();
  const [open, setOpen] = useState(initialOpen);
  const [indexing, setIndexing] = useState(initialIndexing);
  return (
    <div className="max-w-xl space-y-4 rounded border border-line bg-white p-4">
      {msg && <Notice tone="error">{msg}</Notice>}
      <Choice label="Blog is open to the public" description="Off: every /blog address answers 404 and the Blog leaves the sitemap. Admins can still write and preview." checked={open} onChange={(e) => setOpen(e.target.checked)} />
      <Choice label="Search engines may index the Blog" description="Off: Blog pages carry noindex and leave the sitemap. Single articles can also opt out in their SEO settings." checked={indexing} onChange={(e) => setIndexing(e.target.checked)} />
      <Button busy={busy === "s"} onClick={() => void act("s", { op: "settings", open, indexing }, "Blog settings saved.")}>Save settings</Button>
    </div>
  );
}
