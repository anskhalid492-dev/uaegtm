import Link from "next/link";
import { AccessDenied } from "@/components/admin/access-denied";
import { DirectoryTable } from "@/components/admin/workspace-manage";
import { buttonClass, Input, PageHeader, Select } from "@/components/ui";
import { getAdminAccess } from "@/lib/admin/guard";
import { getCoreDb } from "@/lib/db/core";
import { cleanDirectoryFilter, workspaceDirectory } from "@/lib/workspaces/admin-manage";

export const dynamic = "force-dynamic";

type SP = { q?: string; status?: string; trial?: string; paid?: string; min?: string; max?: string; from?: string; to?: string };

// Workspace directory (founder brief 2026-12-20). Every figure comes from the ledger, orders,
// memberships and activity records; "On a trial" and "Has paid" are derived, not account statuses.
export default async function WorkspacesPage({ searchParams }: { searchParams: Promise<SP> }) {
  const access = await getAdminAccess();
  if (!access.ok) return <AccessDenied reason={access.reason} email={access.email} missing={access.missing} />;
  const f = cleanDirectoryFilter((await searchParams) as Record<string, string | undefined>);
  const rows = await workspaceDirectory(await getCoreDb(), f);
  const any = Boolean(f.q || f.status || f.trial || f.paid || f.minCredits !== null || f.maxCredits !== null || f.createdFrom || f.createdTo);
  const label = "mb-1 block text-xs font-medium text-muted";
  return (
    <>
      <PageHeader
        title="Workspaces"
        description="Customer workspaces, newest first. Open one to manage members, status, spending limits and activity."
        actions={
          <Link href="/admin/workspaces/limits" className={buttonClass({ variant: "secondary" })}>
            Technical limits
          </Link>
        }
      />
      <form method="get" role="search" aria-label="Filter workspaces" className="ui-filters mb-4 grid gap-3 rounded border border-line bg-white p-3 sm:grid-cols-2 lg:grid-cols-[minmax(14rem,2fr)_repeat(3,minmax(8rem,1fr))]">
        <div>
          <label htmlFor="q" className={label}>
            Search
          </label>
          <Input id="q" name="q" defaultValue={f.q} placeholder="Name, member email or workspace ID" />
        </div>
        <div>
          <label htmlFor="status" className={label}>
            Status
          </label>
          <Select id="status" name="status" defaultValue={f.status}>
            <option value="">All</option>
            <option value="active">Active</option>
            <option value="restricted">Restricted</option>
            <option value="suspended">Suspended</option>
            <option value="deleted">Deleted</option>
          </Select>
        </div>
        <div>
          <label htmlFor="trial" className={label}>
            Trial
          </label>
          <Select id="trial" name="trial" defaultValue={f.trial}>
            <option value="">Any</option>
            <option value="yes">On a trial</option>
            <option value="no">Not on a trial</option>
          </Select>
        </div>
        <div>
          <label htmlFor="paid" className={label}>
            Payments
          </label>
          <Select id="paid" name="paid" defaultValue={f.paid}>
            <option value="">Any</option>
            <option value="yes">Has paid</option>
            <option value="no">Never paid</option>
          </Select>
        </div>
        <fieldset className="flex gap-2">
          <legend className={label}>Available credits</legend>
          <label htmlFor="min" className="sr-only">
            At least
          </label>
          <Input id="min" name="min" inputMode="numeric" defaultValue={f.minCredits ?? ""} placeholder="Min" />
          <label htmlFor="max" className="sr-only">
            At most
          </label>
          <Input id="max" name="max" inputMode="numeric" defaultValue={f.maxCredits ?? ""} placeholder="Max" />
        </fieldset>
        <fieldset className="flex gap-2 lg:col-span-2">
          <legend className={label}>Created (UAE dates)</legend>
          <label htmlFor="from" className="sr-only">
            Created from
          </label>
          <Input id="from" name="from" type="date" defaultValue={f.createdFrom ?? ""} />
          <label htmlFor="to" className="sr-only">
            Created to
          </label>
          <Input id="to" name="to" type="date" defaultValue={f.createdTo ?? ""} />
        </fieldset>
        <div className="flex items-end gap-2">
          <button type="submit" className={buttonClass({ variant: "primary" })}>
            Apply filters
          </button>
          {any && (
            <Link href="/admin/workspaces" className={buttonClass({ variant: "secondary" })}>
              Clear
            </Link>
          )}
        </div>
      </form>
      <p className="mb-2 text-xs text-muted">
        {rows.length === 100 ? "Showing the newest 100 matches. Filter to narrow down." : `${rows.length} ${rows.length === 1 ? "workspace" : "workspaces"}.`} &ldquo;On a trial&rdquo; means an unexpired trial allocation with credits left; &ldquo;Has paid&rdquo; means at least one verified payment.
      </p>
      <DirectoryTable rows={rows} />
    </>
  );
}
