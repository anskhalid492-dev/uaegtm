// Shared figure layouts for admin pages (admin redesign): a strip of headline figures and a list of figures
// inside a panel. Only for numbers read on the server; nothing here computes a figure.
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { Icon, cx } from "@/components/ui";

export type Kpi = { label: string; value: React.ReactNode; hint?: React.ReactNode; href?: string };

/** One bordered band of headline figures, split by hairlines instead of separate cards. */
export function KpiStrip({ items, label }: { items: Kpi[]; label: string }) {
  return (
    <section aria-label={label} className="ui-panel mb-6 overflow-hidden rounded-lg border border-line bg-white">
      <ul className="grid grid-cols-2 gap-px bg-line sm:grid-cols-3 xl:grid-cols-6">
        {items.map((k) => {
          const inner = (
            <>
              <span className="block text-xs text-muted">{k.label}</span>
              <span className="mt-1.5 block text-[1.375rem] font-semibold leading-7 tracking-tight tabular-nums">{k.value}</span>
              {k.hint && <span className="mt-0.5 block truncate text-xs text-muted">{k.hint}</span>}
            </>
          );
          return (
            <li key={k.label} className="min-w-0 bg-white">
              {k.href ? (
                <Link href={k.href} className="block h-full px-5 py-4 hover:bg-surface/50">
                  {inner}
                </Link>
              ) : (
                <div className="px-5 py-4">{inner}</div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export type Metric = { label: string; value: React.ReactNode; href?: string; tone?: "warn" | "error" };

/** A titled panel of label → figure rows. `name` is the region's accessible name. */
export function MetricPanel({ name, href, linkLabel = "Open", metrics, children, className }: { name: string; href: string; linkLabel?: string; metrics: Metric[]; children?: React.ReactNode; className?: string }) {
  return (
    <section aria-label={name} className={cx("ui-panel flex min-w-0 flex-col rounded-lg border border-line bg-white", className)}>
      <header className="flex items-center justify-between gap-3 px-5 pb-2 pt-4">
        <h2 className="text-[15px] font-semibold">{name}</h2>
        <Link href={href} className="inline-flex items-center gap-0.5 text-xs font-medium text-brand-green hover:underline">
          {linkLabel}
          <span className="sr-only"> {name.toLowerCase()}</span>
          <Icon icon={ChevronRight} size={14} />
        </Link>
      </header>
      <dl className="flex-1 px-5 pb-3">
        {metrics.map((m) => (
          <div key={m.label} className="flex items-baseline justify-between gap-4 border-t border-line py-2.5 first:border-t-0">
            <dt className="text-sm text-muted">{m.href ? <Link href={m.href} className="hover:text-ink hover:underline">{m.label}</Link> : m.label}</dt>
            <dd className={cx("text-sm font-semibold tabular-nums", m.tone === "error" ? "text-danger" : m.tone === "warn" ? "text-warn" : "text-ink")}>{m.value}</dd>
          </div>
        ))}
      </dl>
      {children && <div className="border-t border-line px-5 py-3">{children}</div>}
    </section>
  );
}
