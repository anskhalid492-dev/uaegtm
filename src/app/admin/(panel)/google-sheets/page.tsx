import { AccessDenied } from "@/components/admin/access-denied";
import { PageHeader } from "@/components/ui";
import { getAdminAccess } from "@/lib/admin/guard";
import type { Db } from "@/lib/db/types";
import { adminDeliveries, adminSheetConnections, sheetsStats } from "@/lib/integrations/google/admin";
import { CALLBACK_PATH } from "@/lib/integrations/google/oauth";
import { sheetsEnv } from "@/lib/integrations/google/env";
import { credentialsConfigured, getGoogleSheetsSettings } from "@/lib/integrations/google/settings";
import { appOrigin } from "@/lib/mcp/oauth";
import { SheetsAdmin } from "./view";

export const dynamic = "force-dynamic";

// Admin → Google Sheets (C-91): the global switch, usage, delivery failures, connections and refunds.
export default async function GoogleSheetsPage() {
  const access = await getAdminAccess();
  if (!access.ok) return <AccessDenied reason={access.reason} email={access.email} missing={access.missing} />;
  const env = await sheetsEnv();
  const db = (env as unknown as { DB: Db }).DB;
  const [settings, stats, deliveries, connections] = await Promise.all([getGoogleSheetsSettings(db), sheetsStats(db), adminDeliveries(db, ""), adminSheetConnections(db)]);
  return (
    <>
      <PageHeader
        title="Google Sheets"
        description="Customers can send an export to their own Google Sheets. It is the same export as CSV (same quote, credits and limits); only the destination differs. Off by default."
      />
      <SheetsAdmin initial={{ settings, configured: credentialsConfigured(env), stats, deliveries, connections }} env={env.APP_ENV ?? "development"} callback={`${appOrigin(env)}${CALLBACK_PATH}`} />
    </>
  );
}
