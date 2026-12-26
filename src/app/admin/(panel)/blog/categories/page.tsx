import { AccessDenied } from "@/components/admin/access-denied";
import { BlogTabs } from "@/components/admin/blog/tabs";
import { PageHeader } from "@/components/ui";
import { getAdminAccess } from "@/lib/admin/guard";
import { getCoreDb } from "@/lib/db/core";
import { CategoryManager } from "@/components/admin/blog/managers";
import { categories } from "@/lib/blog/service";

// Admin → Blog → Topics (the Blog's categories): create, edit, reorder, hide and delete (only when unused).
export const dynamic = "force-dynamic";

export default async function BlogTopics() {
  const access = await getAdminAccess();
  if (!access.ok) return <AccessDenied reason={access.reason} email={access.email} missing={access.missing} />;
  return (
    <>
      <PageHeader title="Topics" description="The Blog's categories, at /blog/category/…" />
      <BlogTabs current="categories" />
      <CategoryManager categories={await categories(await getCoreDb())} />
    </>
  );
}
