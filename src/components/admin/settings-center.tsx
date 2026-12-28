// Admin → General settings (admin redesign). Layout parts only: every value arrives from
// src/lib/settings/center.ts, read on the server from its authoritative source.
import Link from "next/link";
import { ArrowUpRight, Ban, Cloud, Code2, PencilLine } from "lucide-react";
import { Icon, StatusBadge, cx } from "@/components/ui";
import { SECTIONS, type SectionId, type SettingItem, type SettingSection, type Source } from "@/lib/settings/center";

const SOURCE: Record<Source, { label: string; icon: typeof PencilLine; tip: string }> = {
  here: { label: "Edit here", icon: PencilLine, tip: "Edited on this page" },
  page: { label: "Managed on its page", icon: ArrowUpRight, tip: "Edited on the linked admin page" },
  worker: { label: "Cloudflare variable", icon: Cloud, tip: "Set in the Cloudflare dashboard (Worker variables and secrets)" },
  code: { label: "Fixed in code", icon: Code2, tip: "Changed only by a reviewed code change" },
  none: { label: "Not available", icon: Ban, tip: "No backend support yet" },
};

export function SourceTag({ source }: { source: Source }) {
  const s = SOURCE[source];
  return (
    <span title={s.tip} className={cx("inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px] font-medium", source === "none" ? "border-dashed border-line-strong text-muted" : source === "here" ? "border-brand-green/30 bg-brand-green-tint text-brand-green-hover" : "border-line text-muted")}>
      <Icon icon={s.icon} size={12} />
      {s.label}
    </span>
  );
}

export function SettingsNav({ active }: { active: SectionId | "overview" }) {
  return (
    <nav aria-label="Settings sections" className="min-w-0 lg:sticky lg:top-24 lg:self-start">
      <ul className="flex gap-1 overflow-x-auto pb-2 lg:flex-col lg:gap-0.5 lg:overflow-visible lg:pb-0">
        {[["overview", "Overview"] as const, ...SECTIONS].map(([id, label]) => (
          <li key={id} className="shrink-0">
            <Link
              href={id === "overview" ? "/admin/settings" : `/admin/settings/${id}`}
              aria-current={active === id ? "page" : undefined}
              className={cx(
                "flex items-center gap-2.5 whitespace-nowrap rounded-md px-3 py-1.5 text-sm",
                active === id ? "bg-white font-medium text-ink shadow-[var(--admin-raise)] ring-1 ring-line" : "text-muted hover:bg-white/70 hover:text-ink",
              )}
            >
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

function valueTone(i: SettingItem) {
  if (!i.tone || i.tone === "neutral") return null;
  return <StatusBadge tone={i.tone === "ok" ? "ok" : i.tone === "warn" ? "warn" : "error"}>{i.value}</StatusBadge>;
}

export function SettingRow({ item }: { item: SettingItem }) {
  const badge = valueTone(item);
  return (
    <div className="grid gap-x-6 gap-y-1.5 border-t border-line px-5 py-3.5 first:border-t-0 md:grid-cols-[minmax(0,15rem)_minmax(0,1fr)_auto] md:items-center">
      <div className="min-w-0">
        <p className="text-sm font-medium">{item.label}</p>
      </div>
      <div className="min-w-0">
        <p className={cx("break-words text-sm", item.source === "none" ? "text-muted" : "text-ink")}>
          {badge ?? item.value}
        </p>
        {item.detail && <p className="mt-0.5 text-xs text-muted">{item.detail}</p>}
      </div>
      <div className="flex items-center gap-2 md:justify-end">
        {item.href && item.source !== "here" ? (
          <Link href={item.href} className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-line px-2 py-0.5 text-[11px] font-medium text-brand-green hover:border-brand-green/40 hover:bg-brand-green-tint">
            {item.source === "page" ? "Change" : "Open"}
            <span className="sr-only"> {item.label.toLowerCase()}</span>
            <Icon icon={ArrowUpRight} size={12} />
          </Link>
        ) : (
          <SourceTag source={item.source} />
        )}
      </div>
    </div>
  );
}

export function SectionGroups({ section }: { section: SettingSection }) {
  return (
    <div className="space-y-5">
      {section.groups.map((g, i) => (
        <section key={g.title ?? i} aria-label={g.title ?? section.title} className="ui-panel overflow-hidden rounded-lg border border-line bg-white">
          {g.title && <h2 className="border-b border-line bg-surface/50 px-5 py-2.5 text-[13px] font-semibold text-ink">{g.title}</h2>}
          <div>
            {g.items.map((item) => (
              <SettingRow key={item.label} item={item} />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

export function SourceLegend() {
  return (
    <ul className="flex flex-wrap gap-2" aria-label="Where each setting is changed">
      {(Object.keys(SOURCE) as Source[]).map((s) => (
        <li key={s} className="flex items-center gap-1.5 text-xs text-muted">
          <SourceTag source={s} />
          <span className="sr-only">: </span>
          <span>{SOURCE[s].tip}</span>
        </li>
      ))}
    </ul>
  );
}
