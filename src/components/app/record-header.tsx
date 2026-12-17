import { Breadcrumbs, type Crumb } from "@/components/ui";

/**
 * The top of a record page (person, company, business, list): the way back, the name, one line of
 * context, a few key facts and the record's main actions. Facts with no value are left out.
 */
export function RecordHeader({ crumbs, title, subtitle, facts = [], actions }: { crumbs: Crumb[]; title: string; subtitle?: string | null; facts?: (string | null | undefined)[]; actions?: React.ReactNode }) {
  const shown = facts.filter((f): f is string => !!f);
  return (
    <header className="space-y-3 border-b border-line pb-4">
      <Breadcrumbs collapse="parent" items={crumbs} />
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight break-words">{title}</h1>
          {subtitle && <p className="mt-1 max-w-prose text-sm text-muted">{subtitle}</p>}
          {shown.length > 0 && (
            <ul className="mt-3 flex flex-wrap gap-1.5" aria-label="Key facts">
              {shown.map((f) => (
                <li key={f} className="rounded border border-line bg-surface px-2 py-0.5 text-xs text-ink">
                  {f}
                </li>
              ))}
            </ul>
          )}
        </div>
        {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
      </div>
    </header>
  );
}
