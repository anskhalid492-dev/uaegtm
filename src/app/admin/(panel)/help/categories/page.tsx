import { AccessDenied } from "@/components/admin/access-denied";
import { CategoryManager } from "@/components/admin/help/managers";
import { HelpTabs } from "@/components/admin/help/tabs";
import { PageHeader } from "@/components/ui";
import { getAdminAccess } from "@/lib/admin/guard";
import { getCoreDb } from "@/lib/db/core";
import { adminCategories, ICONS } from "@/lib/help/service";

export const dynamic = "force-dynamic";

export default async function HelpCategoriesPage() {
  const access = await getAdminAccess();
  if (!access.ok) return <AccessDenied reason={access.reason} email={access.email} missing={access.missing} />;
  const cats = await adminCategories(await getCoreDb());
  return (
    <>
      <PageHeader title="Help Center" description="Categories group articles on the Help Center. A category with articles can't be deleted: move them or archive it." />
      <HelpTabs current="categories" />
      <CategoryManager icons={ICONS} categories={cats} />
    </>
  );
}
