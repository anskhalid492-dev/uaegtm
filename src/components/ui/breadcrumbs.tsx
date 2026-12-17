import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { Icon } from "./icon";

export type Crumb = { label: string; href?: string };

/** Where you are in deep pages. The last item is the current page (not a link). Below 1024px only the current page shows, so it never shrinks to nothing. */
export function Breadcrumbs({ items }: { items: Crumb[] }) {
  return (
    <nav aria-label="Breadcrumb" className="min-w-0">
      <ol className="flex min-w-0 items-center gap-1 text-sm">
        {items.map((c, i) => {
          const last = i === items.length - 1;
          return (
            <li key={`${c.label}-${i}`} className={last ? "flex min-w-0 items-center gap-1" : "hidden min-w-0 items-center gap-1 lg:flex"}>
              {i > 0 && (
                <span className={last ? "hidden lg:inline-flex" : "inline-flex"}>
                  <Icon icon={ChevronRight} size={14} className="text-subtle" />
                </span>
              )}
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
