import { AccessDenied } from "@/components/admin/access-denied";
import { PageHeader } from "@/components/ui";
import { getAdminAccess } from "@/lib/admin/guard";
import { DesignSystemReference } from "./reference";

export const dynamic = "force-dynamic";

export default async function DesignSystemPage() {
  const access = await getAdminAccess();
  if (!access.ok) return <AccessDenied reason={access.reason} email={access.email} missing={access.missing} />;
  return (
    <>
      <PageHeader
        title="Design system"
        description="The colours, type and components every UAEGTM screen is built from, with the rule for each. Examples on this page are interface specimens, not data."
      />
      <DesignSystemReference />
    </>
  );
}
