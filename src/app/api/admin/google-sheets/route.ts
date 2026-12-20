// Admin → Google Sheets API (C-91). requireAdminApi on every request (admin session; same origin for
// changes). GET: switch, setup status, stats, deliveries, connections (never tokens or cell values).
// PUT: the global switch (reason, audited). POST: disconnect a member (reason, audited) or refund an
// export's charge in exceptional cases (reason, audited ledger refund).
import { requireAdminApi } from "@/lib/admin/guard";
import { clientIp, json, readJson } from "@/lib/http";
import { runAdminCreditAction } from "@/lib/credits/admin-actions";
import { adminDeliveries, adminDisconnect, adminSheetConnections, sheetsStats } from "@/lib/integrations/google/admin";
import { oauthClient } from "@/lib/integrations/google/client";
import { sheetsEnv } from "@/lib/integrations/google/env";
import { credentialsConfigured, getGoogleSheetsSettings, saveGoogleSheetsSettings } from "@/lib/integrations/google/settings";
import type { Db } from "@/lib/db/types";

export const dynamic = "force-dynamic";
const ctx = async () => {
  const env = await sheetsEnv();
  return { env, db: (env as unknown as { DB: Db }).DB };
};

export async function GET(request: Request) {
  const auth = await requireAdminApi(request);
  if (!auth.ok) return auth.response;
  const { env, db } = await ctx();
  const status = new URL(request.url).searchParams.get("status") ?? "";
  const [settings, stats, deliveries, connections] = await Promise.all([getGoogleSheetsSettings(db), sheetsStats(db), adminDeliveries(db, status), adminSheetConnections(db)]);
  return json({ settings, configured: credentialsConfigured(env), stats, deliveries, connections });
}

export async function PUT(request: Request) {
  const auth = await requireAdminApi(request);
  if (!auth.ok) return auth.response;
  const b = (await readJson(request, 4_096)) as { settings?: unknown; reason?: unknown } | undefined;
  if (!b) return json({ error: "Invalid request." }, 400);
  const { db } = await ctx();
  const r = await saveGoogleSheetsSettings(db, { email: auth.email, ip: clientIp(request) }, b.settings, b.reason);
  return r.ok ? json({ ok: true, settings: await getGoogleSheetsSettings(db) }) : json({ error: r.error }, 400);
}

export async function POST(request: Request) {
  const auth = await requireAdminApi(request);
  if (!auth.ok) return auth.response;
  const b = (await readJson(request, 4_096)) as { action?: unknown; connectionId?: unknown; exportId?: unknown; workspaceId?: unknown; reason?: unknown; idempotencyKey?: unknown } | undefined;
  const { env, db } = await ctx();
  const admin = { email: auth.email, ip: clientIp(request) };
  if (b?.action === "disconnect" && typeof b.connectionId === "string" && /^gc_[a-f0-9]{32}$/.test(b.connectionId)) {
    const r = await adminDisconnect(db, env, oauthClient(env), admin, b.connectionId, b.reason);
    return r.ok ? json({ ok: true }) : json({ error: r.error }, r.status);
  }
  if (b?.action === "refund") {
    const r = await runAdminCreditAction(db, admin, { action: "refund_export", exportId: b.exportId, workspaceId: b.workspaceId, reason: b.reason, idempotencyKey: b.idempotencyKey });
    return r.ok ? json({ ok: true }) : json({ error: r.message }, r.status);
  }
  return json({ error: "Invalid request." }, 400);
}
