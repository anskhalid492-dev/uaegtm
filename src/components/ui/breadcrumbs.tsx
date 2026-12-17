import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { Icon } from "./icon";

export type Crumb = { label: string; href?: string };

/** Where you are in deep pages. The last item is the current page (not a link). */
export function Breadcrumbs({ items }: { items: Crumb[] }) {
  return (
    <nav aria-label="Breadcrumb" className="min-w-0">
      <ol className="flex min-w-0 items-center gap-1 text-sm">
        {items.map((c, i) => {
          const last = i === items.length - 1;
          return (
            <li key={`${c.label}-${i}`} className="flex min-w-0 items-center gap-1">
              {i > 0 && <Icon icon={ChevronRight} size={14} className="text-subtle" />}
              {last || !c.href ? (
                <span aria-current={last ? "page" : undefined} className={last ? "truncate font-medium text-ink" : "truncate text-muted"}>
                  {c.label}
                </span>
              ) : (
                <Link href={c.href} className="truncate text-muted hover:text-ink">
                  {c.label}
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
