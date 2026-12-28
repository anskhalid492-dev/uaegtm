import { AccessDenied } from "@/components/admin/access-denied";
import { CustomersTable } from "@/components/admin/customer-admin";
import { buttonClass, Input, PageHeader } from "@/components/ui";
import { getAdminAccess } from "@/lib/admin/guard";
import { getCoreDb } from "@/lib/db/core";
import { searchCustomers } from "@/lib/workspaces/admin";

export const dynamic = "force-dynamic";

export default async function CustomersPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const access = await getAdminAccess();
  if (!access.ok) return <AccessDenied reason={access.reason} email={access.email} missing={access.missing} />;
  const q = typeof (await searchParams).q === "string" ? (await searchParams).q!.slice(0, 100) : "";
  const rows = await searchCustomers(await getCoreDb(), q);
  return (
    <>
      <PageHeader title="Customers" description="Everyone who has signed in to the customer app, newest first. Open a customer for their workspaces, invitations, activity and internal notes." />
      <form method="get" role="search" className="ui-filters mb-4 flex max-w-xl gap-2">
        <label htmlFor="q" className="sr-only">
          Search customers
        </label>
        <Input id="q" name="q" defaultValue={q} placeholder="Search by name or email" />
        <button type="submit" className={buttonClass({ variant: "secondary" })}>
          Search
        </button>
      </form>
      {rows.length === 100 && <p className="mb-2 text-xs text-muted">Showing the newest 100 matches. Search to narrow down.</p>}
      <CustomersTable rows={rows} />
    </>
  );
}
