import Link from "next/link";
import { AccessDenied } from "@/components/admin/access-denied";
import { AdminFilters, pick } from "@/components/admin/admin-filters";
import { CreditTabs } from "@/components/admin/credit-tabs";
import { EntriesTable } from "@/components/admin/credits-admin";
import { PageHeader } from "@/components/ui";
import { getAdminAccess } from "@/lib/admin/guard";
import { ENTRY_LABELS, PRODUCT_LABELS, PRODUCTS, type EntryType } from "@/lib/credits/model";
import { listEntries } from "@/lib/credits/reports";
import { getCoreDb } from "@/lib/db/core";

export const dynamic = "force-dynamic";

type SP = { q?: string; type?: string; product?: string; from?: string; to?: string; before?: string; workspace?: string };

export default async function TransactionsPage({ searchParams }: { searchParams: Promise<SP> }) {
  const access = await getAdminAccess();
  if (!access.ok) return <AccessDenied reason={access.reason} email={access.email} missing={access.missing} />;
  const sp = await searchParams;
  const core = await getCoreDb();
  const s = (v: unknown, max = 100) => (typeof v === "string" ? v.slice(0, max) : "");
  const type = pick(sp.type, Object.keys(ENTRY_LABELS) as EntryType[]);
  const product = pick(sp.product, PRODUCTS);
  const day = (v: string) => (/^\d{4}-\d{2}-\d{2}$/.test(v) ? v : "");
  const from = day(s(sp.from, 10));
  const to = day(s(sp.to, 10));
  const q = s(sp.q).trim();
  // Workspace filter by id (from links on workspace pages); only kept if the workspace exists.
  const wsId = /^[A-Za-z0-9_-]{1,64}$/.test(s(sp.workspace)) ? s(sp.workspace) : "";
  const ws = wsId ? await core.prepare("SELECT id, name FROM workspaces WHERE id = ?").bind(wsId).first<{ id: string; name: string }>() : null;
  const r = await listEntries(core, {
    q: q || undefined,
    type: type || undefined,
    product: product || undefined,
    workspaceId: ws?.id,
    // UAE dates → UTC instants
    from: from ? new Date(`${from}T00:00:00+04:00`).toISOString() : undefined,
    to: to ? new Date(new Date(`${to}T00:00:00+04:00`).getTime() + 86_400_000).toISOString() : undefined,
    before: Number(sp.before) || undefined,
  });
  const values = { q, type, product, from, to, workspace: ws?.id ?? "" };
  const qs = new URLSearchParams(Object.entries(values).filter(([, v]) => v) as [string, string][]);
  return (
    <>
      <PageHeader title="Credit management" description="Every credit transaction across all workspaces, newest first. Read-only: changes are made on a workspace's credits page, with a reason." />
      <CreditTabs active="transactions" />
      {ws && (
        <p className="mb-3 flex flex-wrap items-center gap-2 text-sm">
          Workspace: <Link href={`/admin/credits/workspaces/${ws.id}`} className="font-medium text-ink underline underline-offset-4">{ws.name}</Link>
          <Link href={`?${new URLSearchParams(Object.entries({ ...values, workspace: "" }).filter(([, v]) => v) as [string, string][]).toString()}`} className="text-brand-green underline-offset-2 hover:underline">
            Show all workspaces
          </Link>
        </p>
      )}
      <AdminFilters
        label="Filter transactions"
        clearHref={ws ? `/admin/credits/transactions?workspace=${ws.id}` : "/admin/credits/transactions"}
        values={{ q, type, product, from, to }}
        hidden={{ workspace: ws?.id ?? "" }}
        fields={[
          { kind: "search", name: "q", label: "Search", placeholder: "Workspace, email, reason or entry ID" },
          { kind: "select", name: "type", label: "Type", all: "All types", options: Object.entries(ENTRY_LABELS) },
          { kind: "select", name: "product", label: "Product", all: "All products", options: PRODUCTS.map((p) => [p, PRODUCT_LABELS[p]] as const) },
          { kind: "date", name: "from", label: "From (UAE)" },
          { kind: "date", name: "to", label: "To (UAE)" },
        ]}
      />
      <EntriesTable rows={r.rows} showWorkspace={!ws} />
      {r.nextBefore && (
        <p className="mt-3 text-sm">
          <Link href={`?${qs.toString()}${qs.size ? "&" : ""}before=${r.nextBefore}`} className="underline underline-offset-4">Older transactions</Link>
        </p>
      )}
    </>
  );
}
