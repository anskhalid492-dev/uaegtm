/** `level` 2 is for specimens shown inside another page (one h1 per page). */
export function PageHeader({ title, description, actions, level = 1 }: { title: string; description?: string; actions?: React.ReactNode; level?: 1 | 2 }) {
  const H = level === 1 ? "h1" : "h2";
  return (
    <div className="ui-page-header mb-6 flex flex-wrap items-end justify-between gap-4 border-b border-line pb-4">
      <div>
        <H className="ui-page-title text-2xl font-semibold tracking-tight">{title}</H>
        {description && <p className="mt-1 max-w-prose text-sm text-muted">{description}</p>}
      </div>
      {actions}
    </div>
  );
}
