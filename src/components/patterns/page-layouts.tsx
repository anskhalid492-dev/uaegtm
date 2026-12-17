import { cx } from "@/components/ui";

// Page templates (W0 §3.3). Each is a thin layout: the header, the content blocks and their spacing.
// Pages pass real components into the slots; these add no behaviour of their own.

/** List page: header → filters → table → pagination. */
export function ListLayout({ header, filters, children, pagination, className }: { header: React.ReactNode; filters?: React.ReactNode; children: React.ReactNode; pagination?: React.ReactNode; className?: string }) {
  return (
    <div className={cx("max-w-[1200px] space-y-4", className)}>
      {header}
      {filters}
      {children}
      {pagination}
    </div>
  );
}

/** Detail page: header → summary figures → main content (often Tabs), with an optional side column on xl. */
export function DetailLayout({ header, summary, children, aside, className }: { header: React.ReactNode; summary?: React.ReactNode; children: React.ReactNode; aside?: React.ReactNode; className?: string }) {
  return (
    <div className={cx("max-w-[1200px] space-y-6", className)}>
      {header}
      {summary && <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{summary}</div>}
      <div className={cx(!!aside && "grid gap-6 xl:grid-cols-[minmax(0,1fr)_20rem]")}>
        <div className="min-w-0 space-y-6">{children}</div>
        {aside && <aside className="min-w-0 space-y-4">{aside}</aside>}
      </div>
    </div>
  );
}

/** Settings page: sections stacked, each with its own title, help text and one save. */
export function SettingsSection({ title, description, children, footer }: { title: string; description?: React.ReactNode; children: React.ReactNode; footer?: React.ReactNode }) {
  return (
    <section className="grid gap-4 border-t border-line pt-6 first:border-t-0 first:pt-0 lg:grid-cols-[16rem_minmax(0,1fr)]">
      <div>
        <h2 className="text-base font-semibold">{title}</h2>
        {description && <p className="mt-1 text-sm text-muted">{description}</p>}
      </div>
      <div className="min-w-0 max-w-2xl space-y-4">
        {children}
        {footer && <div className="flex flex-wrap gap-2">{footer}</div>}
      </div>
    </section>
  );
}

/** Flow page: one narrow column with the steps on top (checkout, import). */
export function FlowLayout({ steps, header, children, actions }: { steps?: React.ReactNode; header: React.ReactNode; children: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      {steps}
      {header}
      <div className="space-y-4">{children}</div>
      {actions && <div className="flex flex-wrap justify-end gap-2 border-t border-line pt-4">{actions}</div>}
    </div>
  );
}
