"use client";
// Small Admin → Blog actions used on several pages: start a new article, and the row menu in the article list.
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, ConfirmDialog, Input, Menu, Notice, useToast, type MenuItem } from "@/components/ui";
import { blogPost } from "./post";

export function NewArticleButton({ label = "New article" }: { label?: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  return (
    <span className="inline-flex items-center gap-3">
      {err && <span role="alert" className="text-sm text-danger">{err}</span>}
      <Button busy={busy} onClick={async () => {
        setBusy(true);
        const r = await blogPost({ op: "create" });
        setBusy(false);
        if (r.ok) router.push(`/admin/blog/articles/${String(r.data.id)}`);
        else setErr(r.error);
      }}>{label}</Button>
    </span>
  );
}

type Row = { id: string; slug: string; title: string; status: string; version: number; publicUrl: string | null };
export function ArticleRowMenu({ row }: { row: Row }) {
  const router = useRouter();
  const { toast } = useToast();
  const [del, setDel] = useState(false);
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const act = async (body: Record<string, unknown>, ok: string, then?: (d: Record<string, unknown>) => void) => {
    setBusy(true);
    setErr(null);
    const r = await blogPost({ id: row.id, version: row.version, ...body });
    setBusy(false);
    if (!r.ok) { setErr(r.error); toast({ title: r.error, tone: "info" }); return false; }
    toast({ title: ok });
    if (then) then(r.data); else router.refresh();
    return true;
  };
  const live = row.status === "published" || row.status === "scheduled";
  const items: MenuItem[] = [
    { label: "Edit", onSelect: () => router.push(`/admin/blog/articles/${row.id}`) },
    { label: "Preview", onSelect: () => window.open(`/admin/blog-preview/${row.id}`, "_blank", "noopener") },
    ...(row.publicUrl ? [{ label: "View on the site", onSelect: () => window.open(row.publicUrl!, "_blank", "noopener") }] : []),
    { label: "Duplicate", onSelect: () => void act({ op: "duplicate" }, "Copy created as a draft.", (d) => router.push(`/admin/blog/articles/${String(d.id)}`)) },
    ...(row.status !== "published" && row.status !== "archived" ? [{ label: "Publish now", onSelect: () => void act({ op: "publish" }, "Published.") }] : []),
    ...(live ? [{ label: "Unpublish", onSelect: () => void act({ op: "move", kind: "unpublished" }, "Unpublished: the page is no longer public.") }] : []),
    ...(row.status === "archived" ? [{ label: "Restore", onSelect: () => void act({ op: "move", kind: "restore" }, "Restored as a draft.") }] : [{ label: "Archive", onSelect: () => void act({ op: "move", kind: "archived" }, "Archived.") }]),
    ...(!live ? [{ label: "Delete…", danger: true, onSelect: () => { setConfirm(""); setDel(true); } }] : []),
  ];
  return (
    <>
      <Menu label={`More actions for ${row.title || row.slug}`} trigger="More" items={items} />
      <ConfirmDialog open={del} title="Delete this article for good?" confirmLabel="Delete article" busy={busy} confirmDisabled={confirm !== row.slug} onCancel={() => setDel(false)} onConfirm={() => void act({ op: "delete", confirm }, "Article deleted.").then((ok) => ok && setDel(false))}>
        <p className="text-sm">This removes the article and every saved version. It can&apos;t be undone. To keep it without showing it, archive it instead.</p>
        <label htmlFor={`del-${row.id}`} className="mt-3 block text-sm font-medium">Type <code className="rounded bg-surface px-1">{row.slug}</code> to confirm</label>
        <Input id={`del-${row.id}`} className="mt-1" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="off" />
        {err && <Notice tone="error" className="mt-3">{err}</Notice>}
      </ConfirmDialog>
    </>
  );
}
