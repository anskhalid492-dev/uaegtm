import type { Metadata } from "next";
import { headers } from "next/headers";
import { PageHeader, Panel } from "@/components/ui";
import { getCustomerSession } from "@/lib/auth/session";
import { formatUaeTime } from "@/lib/format";
import { Sessions, type SessionRow } from "./sessions";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Account · UAEGTM" };

function device(ua: string | null | undefined): string {
  if (!ua) return "Unknown device";
  const browser = /Edg\//.test(ua) ? "Edge" : /Chrome\//.test(ua) ? "Chrome" : /Firefox\//.test(ua) ? "Firefox" : /Safari\//.test(ua) ? "Safari" : "Browser";
  const os = /iPhone|iPad/.test(ua) ? "iOS" : /Android/.test(ua) ? "Android" : /Mac OS X/.test(ua) ? "macOS" : /Windows/.test(ua) ? "Windows" : /Linux/.test(ua) ? "Linux" : "";
  return os ? `${browser} on ${os}` : browser;
}

export default async function AccountPage() {
  const { session, auth } = await getCustomerSession();
  if (!session || !auth) return null;
  const list = await auth.api.listSessions({ headers: await headers() }).catch(() => []);
  const rows: SessionRow[] = list
    .map((s) => ({
      id: s.id,
      current: s.id === session.session.id,
      device: device(s.userAgent),
      lastActive: formatUaeTime(new Date(s.updatedAt).toISOString()),
      sortKey: new Date(s.updatedAt).getTime(),
    }))
    .sort((a, b) => Number(b.current) - Number(a.current) || b.sortKey - a.sortKey);

  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader title="Account" description="Your sign-in details and the devices signed in to your account." />
      <Panel title="Profile">
        <dl className="grid gap-4 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-xs text-muted">Email</dt>
            <dd className="mt-0.5 font-medium">{session.user.email}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted">Name</dt>
            <dd className="mt-0.5">{session.user.name || "Not set"}</dd>
          </div>
        </dl>
      </Panel>
      <Panel title="Signed-in devices" description="Sign out anywhere you don't recognise. Sessions end automatically after 30 days without use.">
        <Sessions rows={rows} />
      </Panel>
    </div>
  );
}
