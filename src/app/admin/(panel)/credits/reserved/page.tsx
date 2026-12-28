import { AccessDenied } from "@/components/admin/access-denied";
import { CreditTabs } from "@/components/admin/credit-tabs";
import { HoldsTable } from "@/components/admin/credits-admin";
import { buttonClass, PageHeader, Select } from "@/components/ui";
import { getAdminAccess } from "@/lib/admin/guard";
import { listHolds } from "@/lib/credits/reports";
import { getPolicies } from "@/lib/credits/settings";
import { getCoreDb } from "@/lib/db/core";

export const dynamic = "force-dynamic";

export default async function ReservedPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const access = await getAdminAccess();
  if (!access.ok) return <AccessDenied reason={access.reason} email={access.email} missing={access.missing} />;
  const st = (await searchParams).status;
  const status = ["held", "settled", "released", "timed_out", "all"].includes(st ?? "") ? st! : "held";
  const core = await getCoreDb();
  const [rows, p] = await Promise.all([listHolds(core, { status: status === "all" ? "" : status }), getPolicies(core)]);
  return (
    <>
      <PageHeader title="Credit management" description={`Credits reserved by slow jobs. A running job extends its deadline; cleanup (every 15 minutes) releases holds ${p.holdGraceMinutes} minutes past their deadline.`} />
      <CreditTabs active="reserved" />
      <form method="get" className="ui-filters mb-4 flex gap-2">
        <label htmlFor="status" className="sr-only">Status</label>
        <Select id="status" name="status" defaultValue={status} className="w-48">
          <option value="held">Reserved now</option>
          <option value="timed_out">Timed out</option>
          <option value="settled">Settled</option>
          <option value="released">Released</option>
          <option value="all">All</option>
        </Select>
        <button type="submit" className={buttonClass({ variant: "secondary" })}>Apply</button>
      </form>
      <HoldsTable rows={rows} />
    </>
  );
}
