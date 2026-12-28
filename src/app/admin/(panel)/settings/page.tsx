import { getCloudflareContext } from "@opennextjs/cloudflare";
import Link from "next/link";
import { AlertTriangle, ArrowUpRight, ChevronRight } from "lucide-react";
import { AccessDenied } from "@/components/admin/access-denied";
import { SettingsNav, SourceLegend } from "@/components/admin/settings-center";
import { SettingsSearch } from "@/components/admin/settings-search";
import { Icon } from "@/components/ui";
import { getAdminAccess } from "@/lib/admin/guard";
import { getAppEnv } from "@/lib/app-env";
import { ACTION_LABELS } from "@/lib/audit/labels";
import { getCoreDb } from "@/lib/db/core";
import { formatUaeTime } from "@/lib/format";
import { readSettingsCenter, settingsHistory, sourceCounts, type CenterEnv } from "@/lib/settings/center";

export const dynamic = "force-dynamic";

const ENV = { production: "Production", staging: "Staging", development: "Development" } as const;

export default async function GeneralSettingsPage() {
  const access = await getAdminAccess();
  if (!access.ok) return <AccessDenied reason={access.reason} email={access.email} missing={access.missing} />;
  const { env } = await getCloudflareContext({ async: true });
  const appEnv = getAppEnv(env as { APP_ENV?: string });
  const core = await getCoreDb();
  const [center, history] = await Promise.all([readSettingsCenter(core, env as unknown as CenterEnv, appEnv), settingsHistory(core)]);
  const counts = sourceCounts(center.sections);
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  const index = center.sections.flatMap((s) => s.groups.flatMap((g) => g.items.map((i) => ({ section: s.id, sectionTitle: s.title, label: i.label, value: i.value }))));
  const launch = center.sections.find((s) => s.id === "behaviour")!.groups[0].items;

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-[13.5rem_minmax(0,1fr)]">
      <SettingsNav active="overview" />
      <div className="min-w-0">
        <div className="mb-6">
          <h1 className="text-[1.375rem] font-semibold leading-7 tracking-tight">General settings</h1>
          <p className="mt-1 max-w-2xl text-sm text-muted">
            Every platform setting with its current value and where it&apos;s changed. Settings are edited through their own pages and services, so there&apos;s one source for each.
          </p>
        </div>

        <div className="mb-6 max-w-xl">
          <SettingsSearch index={index} />
        </div>

        <section aria-label="Platform" className="ui-panel mb-6 overflow-hidden rounded-lg border border-line bg-white">
          <dl className="grid gap-px bg-line sm:grid-cols-2 xl:grid-cols-4">
            {[
              ["Platform", "UAEGTM"],
              ["Environment", ENV[appEnv]],
              ["Launch status", launch[0].value],
              ["Last settings change", center.lastChange ? `${formatUaeTime(center.lastChange.at)}` : "Never changed"],
            ].map(([k, v]) => (
              <div key={k} className="bg-white px-5 py-4">
                <dt className="text-xs text-muted">{k}</dt>
                <dd className="mt-1 truncate text-[15px] font-semibold">{v}</dd>
              </div>
            ))}
          </dl>
          {center.lastChange && <p className="border-t border-line px-5 py-2.5 text-xs text-muted">Last changed by {center.lastChange.by}.</p>}
        </section>

        {center.warnings.length > 0 && (
          <section aria-label="Warnings" className="ui-panel mb-6 overflow-hidden rounded-lg border border-warn/40 bg-white">
            <ul className="divide-y divide-line">
              {center.warnings.map((w) => (
                <li key={w.text}>
                  <Link href={w.href} className="flex items-center gap-3 px-5 py-3 text-sm hover:bg-surface/60">
                    <Icon icon={AlertTriangle} size={16} className="text-warn" />
                    <span className="flex-1">{w.text}</span>
                    <Icon icon={ChevronRight} size={16} className="text-muted" />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        <h2 className="mb-3 text-[15px] font-semibold">Sections</h2>
        <ul className="mb-8 grid gap-3 md:grid-cols-2">
          {center.sections.map((s) => {
            const items = s.groups.flatMap((g) => g.items);
            const unavailable = items.filter((i) => i.source === "none").length;
            const attention = items.filter((i) => i.tone === "warn" || i.tone === "error").length;
            return (
              <li key={s.id}>
                <Link href={`/admin/settings/${s.id}`} className="ui-panel group flex h-full flex-col rounded-lg border border-line bg-white px-5 py-4 hover:border-line-strong">
                  <span className="flex items-center justify-between gap-3">
                    <span className="text-sm font-semibold">{s.title}</span>
                    <Icon icon={ArrowUpRight} size={15} className="text-muted group-hover:text-brand-green" />
                  </span>
                  <span className="mt-1 text-sm text-muted">{s.summary}</span>
                  <span className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted">
                    <span>{items.length} settings</span>
                    {attention > 0 && <span className="font-medium text-warn">{attention} to check</span>}
                    {unavailable > 0 && <span>{unavailable} not available yet</span>}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>

        <div className="mb-8 grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <section aria-labelledby="where-h" className="ui-panel rounded-lg border border-line bg-white px-5 py-4">
            <h2 id="where-h" className="text-[15px] font-semibold">Where settings are changed</h2>
            <p className="mt-1 text-sm text-muted">
              Of {total} settings: {counts.here} edited here, {counts.page} on their own admin page, {counts.worker} in Cloudflare, {counts.code} fixed in code and {counts.none} not available yet.
            </p>
            <div className="mt-4">
              <SourceLegend />
            </div>
          </section>

          <section aria-labelledby="hist-h" className="ui-panel overflow-hidden rounded-lg border border-line bg-white">
            <header className="flex items-center justify-between px-5 py-3.5">
              <h2 id="hist-h" className="text-[15px] font-semibold">Change history</h2>
              <Link href="/admin/audit-logs" className="text-xs font-medium text-brand-green hover:underline">All audit logs</Link>
            </header>
            {history.length === 0 ? (
              <p className="border-t border-line px-5 py-4 text-sm text-muted">No platform settings have been changed in this environment yet.</p>
            ) : (
              <ol className="border-t border-line">
                {history.map((h) => (
                  <li key={h.id} className="flex items-baseline justify-between gap-4 border-t border-line px-5 py-2.5 text-sm first:border-t-0">
                    <span className="min-w-0">
                      <span className="font-medium">{(ACTION_LABELS as Record<string, string>)[h.action] ?? h.action}</span>
                      <span className="ml-2 truncate text-xs text-muted">{h.actor}</span>
                    </span>
                    <span className="shrink-0 text-xs text-muted">{formatUaeTime(h.at)}</span>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
