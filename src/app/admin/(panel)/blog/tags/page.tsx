import { AccessDenied } from "@/components/admin/access-denied";
import { BlogTabs } from "@/components/admin/blog/tabs";
import { PageHeader } from "@/components/ui";
import { getAdminAccess } from "@/lib/admin/guard";
import { getCoreDb } from "@/lib/db/core";
import { TagManager } from "@/components/admin/blog/managers";
import { TAG_PAGE_MIN, tags } from "@/lib/blog/service";

// Admin → Blog → Tags: names, slugs, descriptions and whether a tag may have a public archive page.
export const dynamic = "force-dynamic";

export default async function BlogTags() {
  const access = await getAdminAccess();
  if (!access.ok) return <AccessDenied reason={access.reason} email={access.email} missing={access.missing} />;
  return (
    <>
      <PageHeader title="Tags" description="Tags group related articles across topics." />
      <BlogTabs current="tags" />
      <TagManager tags={await tags(await getCoreDb())} min={TAG_PAGE_MIN} />
    </>
  );
}
