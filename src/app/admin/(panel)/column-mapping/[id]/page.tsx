import Link from "next/link";
import { notFound } from "next/navigation";
import { AccessDenied } from "@/components/admin/access-denied";
import { DataTable, PageHeader, Panel, StatusBadge } from "@/components/ui";
import { getAdminAccess } from "@/lib/admin/guard";
import { getCoreDb } from "@/lib/db/core";
import { formatUaeTime } from "@/lib/format";
import { findField, type FieldKind } from "@/lib/imports/catalog";
import { templateWithHistory } from "@/lib/imports/workflow";

export const dynamic = "force-dynamic";

// How each field type is cleaned on import (src/lib/imports/normalize.ts). Read-only in Phase 3.0.
const RULE: Record<FieldKind, string> = {
  text: "Trim, collapse spaces, drop control characters and a leading apostrophe",
  email: "Lower-case, format check (format only, not verification)",
  phone: "Parse to E.164 (+971…); Excel-damaged numbers rejected, never guessed",
  url: "Add https:// if missing, validate host; domain derived",
  number: "Decimal number",
  integer: "Whole number",
  date: "ISO date (YYYY-MM-DD)",
  list: "Split on , ; or | and de-duplicate",
  boolean: "Yes/No, True/False, 1/0",
  coordinate: "Decimal degrees within range",
};
const IDENTITY: Record<string, string> = {
  local: "Each row needs a business name plus a Google place ID, CID, phone, website or address; rows without one are rejected.",
  b2b: "Each row needs an email, a LinkedIn profile, or a person's name together with a company; rows without one are rejected.",
};

export default async function TemplatePage({ params }: PageProps<"/admin/column-mapping/[id]">) {
  const access = await getAdminAccess();
  if (!access.ok) return <AccessDenied reason={access.reason} email={access.email} missing={access.missing} />;
  const { id } = await params;
  const t = await templateWithHistory(await getCoreDb(), id);
  if (!t) notFound();
  const { template } = t;
  const rows = template.mapping.columns.map((c) => {
    const f = c.action === "map" ? findField(template.product, c.target) : undefined;
    return { header: c.header, action: c.action, field: f?.label ?? null, rule: f ? RULE[f.kind] : c.action === "extra" ? "Kept unchanged as a custom attribute" : "Not imported" };
  });
  return (
    <>
      <PageHeader
        title={`${template.name} · v${template.version}`}
        description={`Field mapping for ${template.sourceName ?? "no source"}. Apply it in an import's mapping step; saving changes there creates a new version, and older versions stay so past imports remain reproducible.`}
        actions={<Link href="/admin/column-mapping" className="text-sm text-muted hover:text-ink">All templates</Link>}
      />
      <div className="space-y-6">
        <Panel title="Required fields"><p className="text-sm">{IDENTITY[template.product] ?? "—"}</p></Panel>
        <Panel title={`Columns (${rows.length})`} description="Mapped columns go to a standard field and are normalised by its type. Custom attributes are kept as written. Ignored columns are not stored.">
          <DataTable
            caption="Template columns"
            rows={rows}
            rowKey={(r) => r.header}
            empty={{ title: "No columns" }}
            columns={[
              { key: "h", header: "Source column", sortValue: (r) => r.header, render: (r) => <span className="font-medium">{r.header}</span> },
              { key: "a", header: "Use", sortValue: (r) => r.action, render: (r) => <StatusBadge tone={r.action === "map" ? "ok" : "neutral"}>{r.action === "map" ? "Mapped" : r.action === "extra" ? "Custom attribute" : "Ignored"}</StatusBadge> },
              { key: "f", header: "Standard field", sortValue: (r) => r.field ?? "~", render: (r) => r.field ?? <span className="text-muted">—</span> },
              { key: "r", header: "Normalisation", render: (r) => <span className="text-muted">{r.rule}</span> },
            ]}
          />
        </Panel>
        <Panel title="Version history">
          <ul className="divide-y divide-line text-sm">
            {t.versions.map((v) => (
              <li key={v.id} className="flex flex-wrap justify-between gap-2 py-2">
                {v.id === template.id ? <span className="font-medium">Version {v.version} (shown)</span> : <Link href={`/admin/column-mapping/${v.id}`} className="underline-offset-2 hover:underline">Version {v.version}</Link>}
                <span className="text-muted">{v.mapping.columns.filter((c) => c.action === "map").length} mapped · saved {formatUaeTime(v.createdAt)} by {v.createdBy}</span>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </>
  );
}
