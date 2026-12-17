import Link from "next/link";
import { AccessDenied } from "@/components/admin/access-denied";
import { AdminFilters } from "@/components/admin/admin-filters";
import { AuditTable } from "@/components/admin/data-ops-tables";
import { PageHeader } from "@/components/ui";
import { getAdminAccess } from "@/lib/admin/guard";
import { ACTION_GROUPS, ACTION_LABELS } from "@/lib/audit/labels";
import { auditActors, listAudit } from "@/lib/audit/log";
import { getCoreDb } from "@/lib/db/core";

export const dynamic = "force-dynamic";

const day = (v: unknown) => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : "");

export default async function AuditLogsPage({ searchParams }: PageProps<"/admin/audit-logs">) {
  const access = await getAdminAccess();
  if (!access.ok) return <AccessDenied reason={access.reason} email={access.email} missing={access.missing} />;
  const sp = await searchParams;
  const core = await getCoreDb();
  const actors = await auditActors(core);
  const actor = typeof sp.actor === "string" && actors.includes(sp.actor) ? sp.actor : "";
  const action = typeof sp.action === "string" && (sp.action in ACTION_GROUPS || sp.action in ACTION_LABELS) ? sp.action : "";
  const target = typeof sp.target === "string" && /^[\w.:-]{1,128}$/.test(sp.target) ? sp.target : "";
  const from = day(sp.from);
  const to = day(sp.to);
  const raw = sp.before;
  const before = typeof raw === "string" && /^\d+$/.test(raw) ? Number(raw) : undefined;
  const { rows, nextBefore } = await listAudit(core, {
    before,
    actor: actor || undefined,
    action: action || undefined,
    targetId: target || undefined,
    // UAE dates → UTC instants
    from: from ? new Date(`${from}T00:00:00+04:00`).toISOString() : undefined,
    to: to ? new Date(new Date(`${to}T00:00:00+04:00`).getTime() + 86_400_000).toISOString() : undefined,
  });
  const values = { actor, action, target, from, to };
  const qs = new URLSearchParams(Object.entries(values).filter(([, v]) => v) as [string, string][]);
  const href = (extra = "") => `/admin/audit-logs${qs.size || extra ? "?" : ""}${qs}${qs.size && extra ? "&" : ""}${extra}`;
  const actionOptions = [
    ...Object.entries(ACTION_GROUPS).map(([k, v]) => [k, `All: ${v}`] as const),
    ...Object.entries(ACTION_LABELS).sort((a, b) => a[1].localeCompare(b[1])),
  ];

  return (
    <>
      <PageHeader
        title="Audit logs"
        description="Sign-ins and every change made in the admin panel, newest first. Entries can't be edited or deleted. Failed sign-ins are recorded without the typed email or password."
      />
      <AdminFilters
        label="Filter audit logs"
        clearHref="/admin/audit-logs"
        values={values}
        fields={[
          { kind: "select", name: "actor", label: "Admin", all: "Anyone", options: actors.map((a) => [a, a] as const) },
          { kind: "select", name: "action", label: "Action", all: "Any action", options: actionOptions },
          { kind: "search", name: "target", label: "Target ID", placeholder: "Workspace, source or record ID" },
          { kind: "date", name: "from", label: "From (UAE)" },
          { kind: "date", name: "to", label: "To (UAE)" },
        ]}
      />
      <AuditTable rows={rows} />
      {(before !== undefined || nextBefore !== null) && (
        <nav aria-label="Pages" className="mt-4 flex gap-4 text-sm">
          {before !== undefined && <Link href={href()} className="text-muted hover:text-ink">Newest</Link>}
          {nextBefore !== null && <Link href={href(`before=${nextBefore}`)} className="text-muted hover:text-ink">Older</Link>}
        </nav>
      )}
    </>
  );
}
