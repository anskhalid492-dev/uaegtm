import { requireAdminApi } from "@/lib/admin/guard";
import { saveBackupSettings, validateBackupSettings } from "@/lib/backups/settings";
import { getCoreDb } from "@/lib/db/core";
import { clientIp, json, readJson } from "@/lib/http";

export const dynamic = "force-dynamic";

// Save backup settings: { enabled: boolean, frequency: "daily" | "monthly", retentionDays: 7..365 }.
export async function PUT(request: Request) {
  const auth = await requireAdminApi(request);
  if (!auth.ok) return auth.response;
  const v = validateBackupSettings(await readJson(request));
  if (typeof v === "string") return json({ error: v }, 400);
  await saveBackupSettings(await getCoreDb(), v, { email: auth.email, ip: clientIp(request) });
  return json({ settings: v });
}
