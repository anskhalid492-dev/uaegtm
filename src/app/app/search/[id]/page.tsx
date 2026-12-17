import type { Metadata } from "next";
import { FeatureState } from "@/components/app/feature-state";
import { RecordHeader } from "@/components/app/record-header";
import { DetailLayout } from "@/components/patterns";
import { Panel } from "@/components/ui";
import { Facts, OnFileList } from "@/components/b2b/profile-parts";
import { loadBusiness } from "@/lib/b2b/business-load";
import type { StoredHours } from "@/lib/normalize/compact";
import { SaveButton } from "@/components/lists/list-controls";
import { ProfileLists } from "@/components/lists/profile-lists";
import { listContext } from "@/lib/lists/service";
import { requireActiveWorkspacePage } from "@/lib/workspaces/server";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Business · UAEGTM" };

const DAYS = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];

export default async function BusinessPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { core, context, actor } = await requireActiveWorkspacePage();
  const r = await loadBusiness(id, {
    userId: actor.userId,
    workspaceId: context.workspace.id,
  });
  if (r.state !== "ok") return <FeatureState kind={r.state} what="business" back={{ href: "/app/search", label: "Back to Local businesses" }} />;
  const b = r.value;
  // Names of places and categories come from the core database (never hardcoded).
  const ids = JSON.stringify([...b.categories, b.placeId].filter(Boolean));
  const [names, emirate] = await Promise.all([
    core
      .prepare(
        "SELECT id, name_en FROM taxonomy_nodes WHERE id IN (SELECT value FROM json_each(?1)) UNION ALL SELECT id, name_en FROM geo_places WHERE id IN (SELECT value FROM json_each(?1))",
      )
      .bind(ids)
      .all<{ id: string; name_en: string }>(),
    b.emirateCode
      ? core
          .prepare("SELECT name_en FROM emirates WHERE code = ?")
          .bind(b.emirateCode)
          .first<{ name_en: string }>()
      : null,
  ]);
  const name = new Map(names.results.map((n) => [n.id, n.name_en]));
  const lists = await listContext(core, actor, context.workspace.id, `local:${b.id}`);
  const hours = (b.hours as StoredHours[] | null) ?? [];
  const on = (f: string) => b.flags.includes(f as never);
  const status = b.businessStatus === "operational" ? "Open" : b.businessStatus === "temporarily_closed" ? "Temporarily closed" : b.businessStatus === "permanently_closed" ? "Permanently closed" : null;
  const place = [b.placeId ? name.get(b.placeId) : null, emirate?.name_en].filter(Boolean).join(", ");
  const ref = `local:${b.id}`;
  return (
    <DetailLayout
      header={
        <RecordHeader
          crumbs={[{ label: "Local businesses", href: "/app/search" }, { label: b.name }]}
          title={b.name}
          subtitle={b.categories.map((c) => name.get(c) ?? c).join(", ") || null}
          facts={[place || null, status]}
          actions={<SaveButton workspaceId={context.workspace.id} refId={ref} saved={lists.saved} />}
        />
      }
      aside={
        <>
          <Panel title="On file" description="Contact details for local businesses aren't shown, and they can't be revealed or exported.">
            <OnFileList
              items={[
                ["Email", on("email")],
                ["Phone", on("phone")],
                ["WhatsApp", on("whatsapp")],
                ["Instagram", on("instagram")],
                ["Facebook", on("facebook")],
              ]}
            />
          </Panel>
          <ProfileLists workspaceId={context.workspace.id} refId={ref} kind="businesses" inLists={lists.inLists} options={lists.options} />
        </>
      }
    >
      <Panel title="Business">
        {b.description && <p className="mb-4 max-w-prose text-sm">{b.description}</p>}
        <Facts
          rows={[
            ["Status", status],
            ["Area", place || null],
            ["Address", b.address],
            [
              "Website",
              b.website ? (
                <a key="w" href={b.website} target="_blank" rel="noopener noreferrer nofollow" className="text-brand-green hover:underline">
                  {b.website.replace(/^https?:\/\/(www\.)?/, "")}
                </a>
              ) : null,
            ],
          ]}
        />
      </Panel>
      {hours.length > 0 && (
        <Panel title="Opening hours" description="As published by the source.">
          <ul className="divide-y divide-line text-sm">
            {hours.map((h, i) => (
              <li key={i} className="flex justify-between gap-4 py-1.5">
                <span>{DAYS[h.weekday - 1] ?? ""}</span>
                <span className="tabular-nums text-muted">{h.closed ? "Closed" : h.is24h ? "Open 24 hours" : `${h.opens ?? "?"}–${h.closes ?? "?"}`}</span>
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </DetailLayout>
  );
}
