import Link from "next/link";
import { AccessDenied } from "@/components/admin/access-denied";
import { CreditTabs } from "@/components/admin/credit-tabs";
import { EntriesTable } from "@/components/admin/credits-admin";
import { buttonClass, Input, PageHeader, Select } from "@/components/ui";
import { getAdminAccess } from "@/lib/admin/guard";
import { ENTRY_LABELS, PRODUCT_LABELS, PRODUCTS, type EntryType } from "@/lib/credits/model";
import { listEntries } from "@/lib/credits/reports";
import { getCoreDb } from "@/lib/db/core";

export const dynamic = "force-dynamic";

type SP = { q?: string; type?: string; product?: string; from?: string; to?: string; before?: string };

export default async function TransactionsPage({ searchParams }: { searchParams: Promise<SP> }) {
  const access = await getAdminAccess();
  if (!access.ok) return <AccessDenied reason={access.reason} email={access.email} missing={access.missing} />;
  const sp = await searchParams;
  const s = (v: unknown, max = 100) => (typeof v === "string" ? v.slice(0, max) : "");
  const type = (Object.keys(ENTRY_LABELS) as EntryType[]).includes(sp.type as EntryType) ? (sp.type as EntryType) : "";
  const product = (PRODUCTS as readonly string[]).includes(sp.product ?? "") ? sp.product! : "";
  const day = (v: string) => (/^\d{4}-\d{2}-\d{2}$/.test(v) ? v : "");
  const from = day(s(sp.from, 10));
  const to = day(s(sp.to, 10));
  const r = await listEntries(await getCoreDb(), {
    q: s(sp.q) || undefined,
    type: type || undefined,
    product: product || undefined,
    // UAE dates → UTC instants
    from: from ? new Date(`${from}T00:00:00+04:00`).toISOString() : undefined,
    to: to ? new Date(new Date(`${to}T00:00:00+04:00`).getTime() + 86_400_000).toISOString() : undefined,
    before: Number(sp.before) || undefined,
  });
  const qs = new URLSearchParams(Object.entries({ q: s(sp.q), type, product, from, to }).filter(([, v]) => v) as [string, string][]);
  return (
    <>
      <PageHeader title="Credit management" description="Every credit transaction across all workspaces, newest first." />
      <CreditTabs active="transactions" />
      <form method="get" role="search" className="mb-4 flex flex-wrap items-end gap-2">
        <label className="flex flex-col gap-1 text-xs text-muted">Search<Input name="q" defaultValue={s(sp.q)} placeholder="Workspace, email, reason or entry ID" className="w-72" /></label>
        <label className="flex flex-col gap-1 text-xs text-muted">Type
          <Select name="type" defaultValue={type} className="w-48">
            <option value="">All types</option>
            {Object.entries(ENTRY_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </Select>
        </label>
        <label className="flex flex-col gap-1 text-xs text-muted">Product
          <Select name="product" defaultValue={product} className="w-56">
            <option value="">All products</option>
            {PRODUCTS.map((p) => <option key={p} value={p}>{PRODUCT_LABELS[p]}</option>)}
          </Select>
        </label>
        <label className="flex flex-col gap-1 text-xs text-muted">From (UAE)<Input type="date" name="from" defaultValue={from} /></label>
        <label className="flex flex-col gap-1 text-xs text-muted">To (UAE)<Input type="date" name="to" defaultValue={to} /></label>
        <button type="submit" className={buttonClass({ variant: "secondary" })}>Apply</button>
      </form>
      <EntriesTable rows={r.rows} showWorkspace />
      {r.nextBefore && (
        <p className="mt-3 text-sm">
          <Link href={`?${qs.toString()}${qs.size ? "&" : ""}before=${r.nextBefore}`} className="underline underline-offset-4">Older transactions</Link>
        </p>
      )}
    </>
  );
}
