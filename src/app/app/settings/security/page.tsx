import type { Metadata } from "next";
import { LogIn, MonitorSmartphone } from "lucide-react";
import { headers } from "next/headers";
import { DescriptionList, StatusBadge } from "@/components/ui";
import { SettingsPageHeader as PageHeader, SettingsPanel as Panel } from "@/components/settings/kit";
import { getCustomerSession } from "@/lib/auth/session";
import { formatTimeFor } from "@/lib/account/preferences-shared";
import { getPreferences } from "@/lib/account/preferences";
import { requireWorkspacePage } from "@/lib/workspaces/server";
import { SignOutButton } from "../../sign-out-button";
import { Sessions, type SessionRow } from "../../account/sessions";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Login & security · UAEGTM" };

function device(ua: string | null | undefined): string {
  if (!ua) return "Unknown device";
  const browser = /Edg\//.test(ua) ? "Edge" : /Chrome\//.test(ua) ? "Chrome" : /Firefox\//.test(ua) ? "Firefox" : /Safari\//.test(ua) ? "Safari" : "Browser";
  const os = /iPhone|iPad/.test(ua) ? "iOS" : /Android/.test(ua) ? "Android" : /Mac OS X/.test(ua) ? "macOS" : /Windows/.test(ua) ? "Windows" : /Linux/.test(ua) ? "Linux" : "";
  return os ? `${browser} on ${os}` : browser;
}

// How you sign in, and where you're signed in. UAEGTM has no passwords: sign-in is by an emailed
// one-time link or Google, so there is no password to manage here.
export default async function SecurityPage() {
  const { core, actor } = await requireWorkspacePage();
  const timePrefs = (await getPreferences(core, actor.userId)).time;
  const fmt = (iso: string | null | undefined) => formatTimeFor(iso, timePrefs);
  const { session, auth } = await getCustomerSession();
  if (!session || !auth) return null;
  const [list, google] = await Promise.all([
    auth.api.listSessions({ headers: await headers() }).catch(() => []),
    core.prepare(`SELECT 1 AS ok FROM account WHERE userId = ? AND providerId = 'google' LIMIT 1`).bind(actor.userId).first(),
  ]);
  const rows: SessionRow[] = list
    .map((s) => ({ id: s.id, current: s.id === session.session.id, device: device(s.userAgent), lastActive: fmt(new Date(s.updatedAt).toISOString()), sortKey: new Date(s.updatedAt).getTime() }))
    .sort((a, b) => Number(b.current) - Number(a.current) || b.sortKey - a.sortKey);
  return (
    <div className="space-y-5">
      <PageHeader title="Login & security" description="How you sign in and the devices signed in to your account." actions={<SignOutButton button />} />
      <Panel icon={LogIn} title="Sign-in methods">
        <DescriptionList
          columns={2}
          items={[
            { term: "Email link", value: <span className="flex items-center gap-2">{session.user.email} <StatusBadge tone="ok">On</StatusBadge></span> },
            { term: "Google", value: google ? <StatusBadge tone="ok">Connected</StatusBadge> : <span className="text-muted">Not used yet. Choose Google on the sign-in page with the same address.</span> },
            { term: "Password", value: <span className="text-muted">UAEGTM doesn&rsquo;t use passwords: each sign-in link works once.</span> },
            { term: "Account created", value: fmt(new Date(session.user.createdAt).toISOString()) },
          ]}
        />
      </Panel>
      <Panel icon={MonitorSmartphone} title="Signed-in devices" description="Sign out anywhere you don't recognise. Sessions end automatically after 30 days without use.">
        <Sessions rows={rows} />
      </Panel>
    </div>
  );
}
