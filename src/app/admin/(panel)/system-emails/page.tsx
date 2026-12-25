import Link from "next/link";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { AccessDenied } from "@/components/admin/access-denied";
import { PageHeader, StatCard, StatusBadge, type StatusTone } from "@/components/ui";
import { getAdminAccess } from "@/lib/admin/guard";
import { getCoreDb } from "@/lib/db/core";
import { activity, overview } from "@/lib/email/admin";
import { CATEGORIES, templateFor } from "@/lib/email/templates";
import { formatUaeTime } from "@/lib/format";

// Admin → Communications → System Emails (C-140): every template by category with its trigger and real send
// counts from the email log, the provider connection and the latest sends (recipients masked).
export const dynamic = "force-dynamic";
const TONE: Record<string, StatusTone> = { sent: "ok", sending: "info", failed: "error", skipped: "neutral", disabled: "warn" };

export default async function SystemEmailsPage() {
  const access = await getAdminAccess();
  if (!access.ok) return <AccessDenied reason={access.reason} email={access.email} missing={access.missing} />;
  const core = await getCoreDb();
  const { env } = await getCloudflareContext({ async: true });
  const e = env as unknown as { RESEND_API_KEY?: string; APP_ENV?: string; EMAIL_TEST_RECIPIENTS?: string };
  const [o, log] = await Promise.all([overview(core), activity(core, { limit: 30 })]);
  const provider = e.RESEND_API_KEY ? (e.APP_ENV === "production" ? "Resend connected: sending to everyone" : "Resend connected: sending to test addresses only") : "Resend API key not set: emails can't be sent";
  return (
    <>
      <PageHeader title="System emails" description="Every email UAEGTM sends, from send.uaegtm.com. Content is editable; the design, variables and sending rules are built in." />
      <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <StatCard label="Templates" value={o.total} />
        <StatCard label="Active" value={o.active} />
        <StatCard label="Switched off" value={o.disabled} />
        <StatCard label="Sent (30 days)" value={o.sent30.toLocaleString("en-US")} />
        <StatCard label="Failed (30 days)" value={o.failed30.toLocaleString("en-US")} hint={o.sent30 + o.failed30 ? `${Math.round((o.failed30 / (o.sent30 + o.failed30)) * 1000) / 10}% of attempts` : "No sends yet"} />
        <StatCard label="Last activity" value={o.lastActivity ? formatUaeTime(o.lastActivity) : "None yet"} />
      </div>
      <p className="mb-6 rounded border border-line bg-white px-4 py-3 text-sm"><span className="font-medium">Provider:</span> {provider}. Bounces and complaints aren&apos;t tracked yet: Resend webhooks aren&apos;t connected.</p>

      {CATEGORIES.map((c) => {
        const rows = o.templates.filter((t) => t.template.category === c.id);
        if (!rows.length) return null;
        return (
          <section key={c.id} aria-labelledby={`cat-${c.id}`} className="mb-6">
            <h2 id={`cat-${c.id}`} className="mb-2 text-sm font-semibold text-ink">{c.label}</h2>
            <div className="relative overflow-x-auto rounded border border-line bg-white" tabIndex={0} role="region" aria-label={c.label}>
              <table className="w-full min-w-[56rem] text-sm">
                <thead className="bg-surface text-left text-xs text-muted"><tr><th className="px-3 py-2">Email</th><th className="px-3 py-2">Trigger</th><th className="px-3 py-2">Type</th><th className="px-3 py-2">Status</th><th className="px-3 py-2 text-right">Sent (30 d)</th><th className="px-3 py-2">Last sent</th><th className="px-3 py-2">Last edited</th></tr></thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.template.id} className="border-t border-line align-top">
                      <td className="px-3 py-2"><Link href={`/admin/system-emails/${r.template.id}`} className="font-medium text-ink hover:underline">{r.template.name}</Link><p className="text-xs text-muted">{r.content.subject}</p></td>
                      <td className="max-w-[22rem] px-3 py-2 text-xs text-muted">{r.template.trigger}</td>
                      <td className="px-3 py-2">{r.template.mandatory ? <StatusBadge tone="info">Required</StatusBadge> : <StatusBadge tone="neutral">Optional</StatusBadge>}</td>
                      <td className="px-3 py-2">{r.enabled ? <StatusBadge tone="ok">On</StatusBadge> : <StatusBadge tone="warn">Off</StatusBadge>}{r.draft && <p className="mt-1 text-xs text-muted">Unpublished draft</p>}</td>
                      <td className="px-3 py-2 text-right tabular-nums">{r.stats.sent}{r.stats.failed ? <span className="text-xs text-[#B42318]"> · {r.stats.failed} failed</span> : null}</td>
                      <td className="px-3 py-2 text-xs text-muted">{r.stats.last_sent ? formatUaeTime(r.stats.last_sent) : "—"}</td>
                      <td className="px-3 py-2 text-xs text-muted">{r.updatedAt ? `${formatUaeTime(r.updatedAt)} · v${r.version}` : "Default content"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        );
      })}

      <section aria-labelledby="log-title">
        <h2 id="log-title" className="mb-2 text-sm font-semibold text-ink">Latest sends</h2>
        <div className="relative overflow-x-auto rounded border border-line bg-white" tabIndex={0} role="region" aria-label="Latest sends">
          <table className="w-full min-w-[56rem] text-sm">
            <thead className="bg-surface text-left text-xs text-muted"><tr><th className="px-3 py-2">When</th><th className="px-3 py-2">Email</th><th className="px-3 py-2">Recipient</th><th className="px-3 py-2">Status</th><th className="px-3 py-2">Provider message</th><th className="px-3 py-2">Reason</th></tr></thead>
            <tbody>
              {log.length === 0 && <tr><td colSpan={6} className="px-3 py-8 text-center text-muted">No emails have been sent from this environment yet.</td></tr>}
              {log.map((l) => (
                <tr key={l.id} className="border-t border-line">
                  <td className="px-3 py-2 text-xs text-muted">{formatUaeTime(l.created_at)}</td>
                  <td className="px-3 py-2">{templateFor(l.template_id)?.name ?? l.template_id}{l.test ? <span className="ml-2 text-xs text-muted">Test</span> : null}</td>
                  <td className="px-3 py-2 font-mono text-xs">{l.recipient}</td>
                  <td className="px-3 py-2"><StatusBadge tone={TONE[l.status] ?? "neutral"}>{l.status}</StatusBadge>{l.attempts > 1 ? <span className="ml-1 text-xs text-muted">{l.attempts} tries</span> : null}</td>
                  <td className="px-3 py-2 font-mono text-xs text-muted">{l.provider_id ?? "—"}</td>
                  <td className="px-3 py-2 text-xs text-muted">{l.reason ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
