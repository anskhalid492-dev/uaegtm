import { AccessDenied } from "@/components/admin/access-denied";
import { BlogTabs } from "@/components/admin/blog/tabs";
import { PageHeader } from "@/components/ui";
import { getAdminAccess } from "@/lib/admin/guard";
import { getCoreDb } from "@/lib/db/core";
import { AuthorManager } from "@/components/admin/blog/managers";
import { AUTHOR_PAGE_MIN } from "@/lib/blog/route-data";
import { authors, mediaByIds } from "@/lib/blog/service";

// Admin → Blog → Authors: bylines, short biographies, photos and links (never invented credentials).
export const dynamic = "force-dynamic";

export default async function BlogAuthors() {
  const access = await getAdminAccess();
  if (!access.ok) return <AccessDenied reason={access.reason} email={access.email} missing={access.missing} />;
  const core = await getCoreDb();
  const list = await authors(core);
  const photos = await mediaByIds(core, list.map((a) => a.photo).filter((x): x is string => !!x));
  return (
    <>
      <PageHeader title="Authors" description="Who wrote each article." />
      <BlogTabs current="authors" />
      <AuthorManager authors={list} photos={[...photos.values()]} min={AUTHOR_PAGE_MIN} />
    </>
  );
}
