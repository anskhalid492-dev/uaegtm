import { cx } from "./cx";

/** A titled section of a page. Use headings in order: the page has h1, panels use h2. */
export function Panel({ title, description, actions, children, className }: { title?: string; description?: React.ReactNode; actions?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={cx("ui-panel rounded border border-line bg-white", className)}>
      {(title || actions) && (
        <header className="ui-panel-head flex flex-wrap items-start justify-between gap-3 border-b border-line px-4 py-3">
          <div>
            {title && <h2 className="text-base font-semibold">{title}</h2>}
            {description && <p className="mt-0.5 max-w-prose text-sm text-muted">{description}</p>}
          </div>
          {actions}
        </header>
      )}
      <div className="ui-panel-body p-4">{children}</div>
    </section>
  );
}
