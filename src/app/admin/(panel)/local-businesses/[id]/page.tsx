import Link from "next/link";
import { notFound } from "next/navigation";
import { AccessDenied } from "@/components/admin/access-denied";
import { CorrectField } from "@/components/admin/datamgmt/correct-field";
import { Notice, PageHeader, Panel, StatusBadge } from "@/components/ui";
import { getAdminAccess } from "@/lib/admin/guard";
import { formatUaeTime } from "@/lib/format";
import { importEnv } from "@/lib/imports/env";
import { emirateName } from "@/lib/imports/transform";
import { CORRECTABLE, getLocation } from "@/lib/normalize/records";
import { listPlaces } from "@/lib/reference/geography";
import type { DetailStore } from "@/lib/normalize/provenance-store";
import { sourceKey } from "@/lib/sources/key";
import { listNodes, nodePaths } from "@/lib/reference/taxonomy";

export const dynamic = "force-dynamic";
const DAYS = ["", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const FIELD_LABEL: Record<string, string> = {
  name: "Name",
  emirate_code: "Emirate",
  place_id: "Place",
  primary_category: "Primary category",
  website: "Website",
  domain: "Domain",
  hours: "Opening hours",
  business_status: "Business status",
  coordinates: "Coordinates",
  address: "Address",
};
const fieldLabel = (f: string) =>
  FIELD_LABEL[f] ??
  (f.startsWith("contact:")
    ? "Contact point"
    : f.replace(
        /^(social|external_id|attribute)\./,
        (m) => `${m.slice(0, -1).replace("_", " ")}: `,
      ));

export default async function LocalBusinessPage({
  params,
}: PageProps<"/admin/local-businesses/[id]">) {
  const access = await getAdminAccess();
  if (!access.ok)
    return (
      <AccessDenied
        reason={access.reason}
        email={access.email}
        missing={access.missing}
      />
    );
  const { id } = await params;
  const env = await importEnv();
  const r = await getLocation(
    env.intakeFor("local"),
    env.identity,
    id,
    env.bucket as unknown as DetailStore,
  );
  if (!r) notFound();
  const [places, nodes, sources] = await Promise.all([
    listPlaces(env.core),
    listNodes(env.core),
    env.core
      .prepare("SELECT id, name, data_kind FROM data_sources")
      .all<{ id: string; name: string; data_kind: string }>(),
  ]);
  const placeName = new Map(places.map((p) => [p.id, p.nameEn]));
  const paths = nodePaths(nodes);
  // Rows store the compact source key (sources/key.ts); both forms resolve to the name.
  const sourceName = new Map(
    sources.results.flatMap((s) => {
      const n = `${s.name}${s.data_kind === "synthetic" ? " (synthetic)" : ""}`;
      return [
        [s.id, n],
        [sourceKey(s.id), n],
      ] as [string, string][];
    }),
  );
  sourceName.set("admin", "Admin correction");
  const l = r.location as Record<string, string | number | null> & {
    version: number;
  };
  const str = (k: string) =>
    l[k] === null || l[k] === undefined || l[k] === "" ? null : String(l[k]);
  const rows: [string, React.ReactNode][] = [
    ["Name", str("name")],
    ["Emirate", str("emirate_code") ? emirateName(str("emirate_code")!) : null],
    [
      "Place",
      str("place_id") ? (
        (placeName.get(str("place_id")!) ?? str("place_id"))
      ) : (
        <span className="text-muted">Not mapped (in review)</span>
      ),
    ],
    ["Address", str("address")],
    ["Business status", str("business_status")?.replace(/_/g, " ")],
    ["Website", str("website")],
    ["Coordinates", l.lat !== null ? `${l.lat}, ${l.lng}` : null],
    ["Organisation", str("organization_id")],
    ["Rule set", `v${l.rule_version}`],
    [
      "Duplicate of",
      str("duplicate_of") ? (
        <Link
          href={`/admin/local-businesses/${str("duplicate_of")}`}
          className="hover:underline"
        >
          {str("duplicate_of")}
        </Link>
      ) : null,
    ],
  ];
  const ok = new Set(["active"]);
  const placeOptions = places
    .filter(
      (p) =>
        ok.has(p.status) &&
        (!str("emirate_code") || p.emirateCode === str("emirate_code")),
    )
    .map((p) => ({ value: p.id, label: p.nameEn }));

  return (
    <>
      <PageHeader
        title={String(l.name)}
        description={`${sourceName.get(String(l.origin_source_id)) ?? "Unknown dataset"} · updated ${formatUaeTime(String(l.updated_at))}`}
        actions={
          <span className="flex items-center gap-3">
            <StatusBadge
              tone={
                l.duplicate_of
                  ? "warn"
                  : l.publish_status === "published"
                    ? "ok"
                    : "neutral"
              }
            >
              {l.duplicate_of ? "Duplicate" : String(l.publish_status)}
            </StatusBadge>
            <Link
              href="/admin/local-businesses"
              className="text-sm text-muted hover:text-ink"
            >
              All records
            </Link>
          </span>
        }
      />
      <div className="space-y-6">
        <div className="grid gap-6 lg:grid-cols-2">
          <Panel title="Record">
            <dl className="divide-y divide-line text-sm">
              {rows.map(([k, v]) => (
                <div key={k} className="flex justify-between gap-4 py-1.5">
                  <dt className="text-muted">{k}</dt>
                  <dd className="text-right">
                    {v ?? <span className="text-muted">None</span>}
                  </dd>
                </div>
              ))}
            </dl>
          </Panel>
          <Panel title="Categories, hours and profiles">
            <div className="space-y-3 text-sm">
              <p>
                {r.categories.length ? (
                  r.categories
                    .map(
                      (c) =>
                        `${paths.get(c.node_id) ?? c.node_id}${c.is_primary ? " (primary)" : ""}`,
                    )
                    .join(" · ")
                ) : (
                  <span className="text-muted">No mapped category</span>
                )}
              </p>
              <p>
                {r.hours.length ? (
                  r.hours
                    .map(
                      (h) =>
                        `${DAYS[h.weekday]} ${h.is_24h ? "24 h" : h.closed ? "closed" : `${h.opens}–${h.closes}`}`,
                    )
                    .join(" · ")
                ) : (
                  <span className="text-muted">No opening hours</span>
                )}
              </p>
              <p>
                {r.socials.length ? (
                  r.socials.map((s) => (
                    <a
                      key={s.url}
                      href={s.url}
                      rel="noreferrer noopener"
                      target="_blank"
                      className="me-3 hover:underline"
                    >
                      {s.network}
                    </a>
                  ))
                ) : (
                  <span className="text-muted">No social profiles</span>
                )}
              </p>
              <p className="text-muted">
                {r.externalIds.map((e) => e.system).join(", ") ||
                  "No external identifiers"}
              </p>
            </div>
          </Panel>
        </div>
        <Panel
          title="Contact points"
          description="Stored encrypted in the identity database. Shown by type only; values are revealed only through the paid, logged reveal flow (later phase)."
        >
          {r.contacts.length ? (
            <ul className="divide-y divide-line text-sm">
              {r.contacts.map((c) => (
                <li
                  key={c.id}
                  className="flex flex-wrap justify-between gap-2 py-1.5"
                >
                  <span>
                    {c.kind}
                    {c.line_type ? ` · ${c.line_type.replace("_", " ")}` : ""}
                    {c.email_domain ? ` · @${c.email_domain}` : ""}
                  </span>
                  <span className="text-muted">
                    {c.verification_status === "unverified"
                      ? "Format valid, not verified"
                      : c.verification_status}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted">No contact points.</p>
          )}
        </Panel>
        <Panel
          title="Correct a field"
          description="Corrections win over every source value, survive re-normalising, and are recorded below and in the audit log."
        >
          <CorrectField
            id={id}
            version={l.version}
            fields={Object.entries(CORRECTABLE).map(([key, label]) => ({
              key,
              label,
              current: str(key),
            }))}
            places={placeOptions}
          />
        </Panel>
        <Panel
          title={`Field history (${r.provenance.length})`}
          description="Where every value came from: dataset, column, rule set, licence and privacy class. The selected value is the one shown."
        >
          {r.detailUnavailable > 0 && (
            <Notice tone="warn">
              The field-level detail of {r.detailUnavailable} source record
              {r.detailUnavailable === 1 ? "" : "s"} is kept in private storage
              and couldn&apos;t be read just now. The source, file and row are
              still recorded. Reload to try again.
            </Notice>
          )}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-xs text-muted">
                <tr>
                  <th className="py-1 pe-3 font-medium">Field</th>
                  <th className="py-1 pe-3 font-medium">Source</th>
                  <th className="py-1 pe-3 font-medium">Column</th>
                  <th className="py-1 pe-3 font-medium">Rules</th>
                  <th className="py-1 pe-3 font-medium">Licence</th>
                  <th className="py-1 pe-3 font-medium">Privacy</th>
                  <th className="py-1 font-medium">Shown</th>
                </tr>
              </thead>
              <tbody>
                {r.provenance.map((p, i) => (
                  <tr key={i} className="border-t border-line">
                    <td className="py-1 pe-3">{fieldLabel(p.field)}</td>
                    <td className="py-1 pe-3">
                      {sourceName.get(p.source_id) ?? p.source_id}
                    </td>
                    <td className="py-1 pe-3 text-muted">
                      {p.original_column ?? "—"}
                    </td>
                    <td className="py-1 pe-3">v{p.rule_version}</td>
                    <td className="py-1 pe-3">{p.licence_class}</td>
                    <td className="py-1 pe-3">
                      {p.privacy_class.replace("_", " ")}
                    </td>
                    <td className="py-1">{p.selected ? "Yes" : "No"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {r.corrections.length > 0 && (
            <ul className="mt-3 text-sm text-muted">
              {r.corrections.map((c) => (
                <li key={c.field}>
                  {CORRECTABLE[c.field as keyof typeof CORRECTABLE]} corrected
                  by {c.corrected_by} on {formatUaeTime(c.corrected_at)}:{" "}
                  {c.reason}
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </>
  );
}
