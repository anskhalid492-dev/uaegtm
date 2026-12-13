import { AccessDenied } from "@/components/admin/access-denied";
import { LimitsForm } from "@/components/admin/customer-admin";
import { PageHeader, Panel } from "@/components/ui";
import { getAdminAccess } from "@/lib/admin/guard";
import { getCoreDb } from "@/lib/db/core";
import { getLimits } from "@/lib/workspaces/limits";

export const dynamic = "force-dynamic";

export default async function LimitsPage() {
  const access = await getAdminAccess();
  if (!access.ok) return <AccessDenied reason={access.reason} email={access.email} missing={access.missing} />;
  const limits = await getLimits(await getCoreDb());
  return (
    <>
      <PageHeader title="Workspace limits" description="Technical limits that protect against abuse. These aren't plan or seat limits; those come with pricing. Changes are audit-logged." />
      <Panel>
        <LimitsForm initial={limits} />
      </Panel>
    </>
  );
}
