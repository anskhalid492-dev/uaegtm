import { AccessDenied } from "@/components/admin/access-denied";
import { EmiratesTable } from "@/components/admin/data-ops-tables";
import { GeographyPanel } from "@/components/admin/datamgmt/geography-panel";
import { PageHeader } from "@/components/ui";
import { getAdminAccess } from "@/lib/admin/guard";
import { getCoreDb } from "@/lib/db/core";
import { KIND_LABEL, listAliases, listPlaces, listReferenceSources } from "@/lib/reference/geography";

export const dynamic = "force-dynamic";

export default async function GeographyPage() {
  const access = await getAdminAccess();
  if (!access.ok) return <AccessDenied reason={access.reason} email={access.email} missing={access.missing} />;
  const core = await getCoreDb();
  const [{ results: emirates }, places, aliases, sources] = await Promise.all([
    core.prepare("SELECT code, name_en, name_ar FROM emirates ORDER BY sort_order").all<{ code: string; name_en: string; name_ar: string }>(),
    listPlaces(core),
    listAliases(core),
    listReferenceSources(core),
  ]);
  const emirateName = new Map(emirates.map((e) => [e.code, e.name_en]));
  const placeName = new Map(places.map((p) => [p.id, p.nameEn]));

  return (
    <>
      <PageHeader title="Geographic management" description="Reference geography shared by every product: the seven emirates, and the places inside them with English and Arabic names and aliases. Imported area values are matched against these; unknown ones go to the review queue." />
      <h2 className="mb-2 text-sm font-medium">Emirates</h2>
      <EmiratesTable emirates={emirates.map((r) => ({ code: r.code, nameEn: r.name_en, nameAr: r.name_ar }))} />
      <div className="mt-8">
        <GeographyPanel
          emirates={emirates.map((e) => ({ code: e.code, name: e.name_en }))}
          places={places.map((p) => ({
            id: p.id, emirateCode: p.emirateCode, emirate: emirateName.get(p.emirateCode) ?? p.emirateCode, parentId: p.parentId, parentName: p.parentId ? (placeName.get(p.parentId) ?? null) : null,
            kind: p.kind, kindLabel: KIND_LABEL[p.kind], nameEn: p.nameEn, nameAr: p.nameAr, externalCode: p.externalCode, lat: p.lat, lng: p.lng, sourceName: p.sourceName, status: p.status, version: p.version,
            aliases: aliases.filter((a) => a.placeId === p.id).map((a) => ({ id: a.id, alias: a.alias, origin: a.origin })),
          }))}
          sources={sources.map((s) => ({ id: s.id, name: s.name, licence: s.licence, url: s.url, retrievedOn: s.retrievedOn }))}
        />
      </div>
    </>
  );
}
