import { cx } from "./cx";

export type DescriptionItem = { term: string; value: React.ReactNode };

/** Label → value pairs (order details, profiles). Two columns from `sm` up when `columns={2}`. */
export function DescriptionList({ items, columns = 1, className }: { items: DescriptionItem[]; columns?: 1 | 2; className?: string }) {
  return (
    <dl className={cx("grid gap-x-8 gap-y-3 text-sm", columns === 2 && "sm:grid-cols-2", className)}>
      {items.map((i) => (
        <div key={i.term} className="min-w-0">
          <dt className="text-xs text-muted">{i.term}</dt>
          <dd className="mt-0.5 break-words text-ink">{i.value}</dd>
        </div>
      ))}
    </dl>
  );
}
