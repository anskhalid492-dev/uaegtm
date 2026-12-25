import Link from "next/link";
import { notFound } from "next/navigation";
import { AccessDenied } from "@/components/admin/access-denied";
import { EmailEditor } from "@/components/admin/emails/email-editor";
import { PageHeader, StatusBadge, type StatusTone } from "@/components/ui";
import { getAdminAccess } from "@/lib/admin/guard";
import { getCoreDb } from "@/lib/db/core";
import { activity } from "@/lib/email/admin";
import { loadTemplate, revisions } from "@/lib/email/store";
import { CATEGORIES } from "@/lib/email/templates";
import { formatUaeTime } from "@/lib/format";

export const dynamic = "force-dynamic";
const TONE: Record<string, StatusTone> = { sent: "ok", sending: "info", failed: "error", skipped: "neutral", disabled: "warn" };

export default async function EditSystemEmail({ params }: { params: Promise<{ id: string }> }) {
  const access = await getAdminAccess();
  if (!access.ok) return <AccessDenied reason={access.reason} email={access.email} missing={access.missing} />;
  const core = await getCoreDb();
  const id = decodeURIComponent((await params).id);
  const e = await loadTemplate(core, id);
  if (!e) notFound();
  const [revs, log] = await Promise.all([revisions(core, id), activity(core, { template: id, limit: 20 })]);
  const t = e.template;
  return (
    <>
      <PageHeader title={t.name} description={`${CATEGORIES.find((c) => c.id === t.category)!.label} · Sent when: ${t.trigger} · To: ${t.recipient}`} actions={<Link href="/admin/system-emails" className="text-sm text-muted hover:underline">All system emails</Link>} />
      <EmailEditor key={`${e.version}-${e.updatedAt ?? ""}`} id={t.id} mandatory={t.mandatory} enabled={e.enabled} published={e.content} draft={e.draft} defaults={t.defaults} variables={t.variables} revisions={revs} adminEmail={access.admin.email} />
      <section aria-labelledby="sends" className="mt-8">
        <h2 id="sends" className="mb-2 text-sm font-semibold text-ink">Recent sends of this email</h2>
        <div className="relative overflow-x-auto rounded border border-line bg-white" tabIndex={0} role="region" aria-label="Recent sends">
          <table className="w-full min-w-[44rem] text-sm">
            <thead className="bg-surface text-left text-xs text-muted"><tr><th className="px-3 py-2">When</th><th className="px-3 py-2">Recipient</th><th className="px-3 py-2">Status</th><th className="px-3 py-2">Provider message</th><th className="px-3 py-2">Reason</th></tr></thead>
            <tbody>
              {log.length === 0 && <tr><td colSpan={5} className="px-3 py-6 text-center text-muted">Not sent from this environment yet.</td></tr>}
              {log.map((l) => (
                <tr key={l.id} className="border-t border-line">
                  <td className="px-3 py-2 text-xs text-muted">{formatUaeTime(l.created_at)}{l.test ? " · Test" : ""}</td>
                  <td className="px-3 py-2 font-mono text-xs">{l.recipient}</td>
                  <td className="px-3 py-2"><StatusBadge tone={TONE[l.status] ?? "neutral"}>{l.status}</StatusBadge></td>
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
