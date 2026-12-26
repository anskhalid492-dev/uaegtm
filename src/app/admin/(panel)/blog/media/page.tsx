import { AccessDenied } from "@/components/admin/access-denied";
import { BlogTabs } from "@/components/admin/blog/tabs";
import { PageHeader } from "@/components/ui";
import { getAdminAccess } from "@/lib/admin/guard";
import { getCoreDb } from "@/lib/db/core";
import { MediaLibrary } from "@/components/admin/blog/managers";
import { listMedia } from "@/lib/blog/service";

// Admin → Blog → Media: every uploaded image, its details, where it's used, replace and delete (only if unused).
export const dynamic = "force-dynamic";

export default async function BlogMedia({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const access = await getAdminAccess();
  if (!access.ok) return <AccessDenied reason={access.reason} email={access.email} missing={access.missing} />;
  const sp = await searchParams;
  const q = sp.q?.trim().slice(0, 80) ?? "";
  const type = sp.type ?? "";
  const r = await listMedia(await getCoreDb(), { q: q || undefined, type: type || undefined, page: Math.max(1, Number(sp.page) || 1) });
  return (
    <>
      <PageHeader title="Media" description="Images for articles, covers, share cards and author photos." />
      <BlogTabs current="media" />
      <MediaLibrary items={r.items} total={r.total} page={r.page} q={q} type={type} />
    </>
  );
}
