import Link from "next/link";
import { AccessDenied } from "@/components/admin/access-denied";
import { WorkspacesTable } from "@/components/admin/customer-admin";
import { buttonClass, Input, PageHeader, Select } from "@/components/ui";
import { getAdminAccess } from "@/lib/admin/guard";
import { getCoreDb } from "@/lib/db/core";
import { searchWorkspaces } from "@/lib/workspaces/admin";

export const dynamic = "force-dynamic";

export default async function WorkspacesPage({ searchParams }: { searchParams: Promise<{ q?: string; status?: string }> }) {
  const access = await getAdminAccess();
  if (!access.ok) return <AccessDenied reason={access.reason} email={access.email} missing={access.missing} />;
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.slice(0, 100) : "";
  const status = typeof sp.status === "string" ? sp.status : "";
  const rows = await searchWorkspaces(await getCoreDb(), q, status);
  return (
    <>
      <PageHeader
        title="Workspaces"
        description="Customer workspaces, newest first. Open one to see members and invitations, suspend or reactivate it, and keep internal notes."
        actions={
          <Link href="/admin/workspaces/limits" className={buttonClass({ variant: "secondary" })}>
            Technical limits
          </Link>
        }
      />
      <form method="get" role="search" className="mb-4 flex max-w-2xl flex-wrap gap-2">
        <label htmlFor="q" className="sr-only">
          Search workspaces
        </label>
        <Input id="q" name="q" defaultValue={q} placeholder="Search by name or member email" className="min-w-64 flex-1" />
        <label htmlFor="status" className="sr-only">
          Status
        </label>
        <Select id="status" name="status" defaultValue={status} className="w-40">
          <option value="">All statuses</option>
          <option value="active">Active</option>
          <option value="suspended">Suspended</option>
          <option value="deleted">Deleted</option>
        </Select>
        <button type="submit" className={buttonClass({ variant: "secondary" })}>
          Apply
        </button>
      </form>
      {rows.length === 100 && <p className="mb-2 text-xs text-muted">Showing the newest 100 matches. Search to narrow down.</p>}
      <WorkspacesTable rows={rows} />
    </>
  );
}
