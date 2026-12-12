import { AccessDenied } from "@/components/admin/access-denied";
import { EmiratesTable } from "@/components/admin/data-ops-tables";
import { PageHeader } from "@/components/admin/page-header";
import { StatusBadge } from "@/components/admin/status-badge";
import { getAdminAccess } from "@/lib/admin/guard";
import { getCoreDb } from "@/lib/db/core";

export const dynamic = "force-dynamic";

export default async function GeographyPage() {
  const access = await getAdminAccess();
  if (!access.ok) return <AccessDenied reason={access.reason} email={access.email} missing={access.missing} />;
  const { results } = await (await getCoreDb())
    .prepare("SELECT code, name_en, name_ar FROM emirates ORDER BY sort_order")
    .all<{ code: string; name_en: string; name_ar: string }>();

  return (
    <>
      <PageHeader title="Geographic management" description="Reference geography shared by every product. Imported records are matched against these values." />
      <h2 className="mb-2 text-sm font-medium">Emirates</h2>
      <EmiratesTable emirates={results.map((r) => ({ code: r.code, nameEn: r.name_en, nameAr: r.name_ar }))} />
      <div className="mt-10 max-w-prose space-y-2 text-sm">
        <h2 className="font-medium">Free zones and areas</h2>
        <p>
          <StatusBadge tone="planned">Not available yet</StatusBadge>
        </p>
        <p className="text-muted">
          Free zones and areas will be added from official authority lists, with each entry&apos;s source recorded, rather than typed in from memory.
        </p>
      </div>
    </>
  );
}
