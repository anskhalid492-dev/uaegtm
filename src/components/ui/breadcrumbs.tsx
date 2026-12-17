import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { Icon } from "./icon";

export type Crumb = { label: string; href?: string };

/**
 * Where you are in deep pages. The last item is the current page (not a link).
 * Below 1024px the trail collapses so it never shrinks to nothing:
 * - "current" (top bars): only the current page shows;
 * - "parent" (page content): only a back link to the parent shows, since the page title already names the page.
 */
export function Breadcrumbs({ items, collapse = "current" }: { items: Crumb[]; collapse?: "current" | "parent" }) {
  const parent = collapse === "parent" ? [...items.slice(0, -1)].reverse().find((c) => c.href) : undefined;
  return (
    <nav aria-label="Breadcrumb" className="min-w-0">
      {parent?.href && (
        <Link href={parent.href} className="inline-flex items-center gap-1 text-sm text-muted hover:text-ink lg:hidden">
          <Icon icon={ChevronLeft} size={14} />
          {parent.label}
        </Link>
      )}
      <ol className={parent ? "hidden min-w-0 items-center gap-1 text-sm lg:flex" : "flex min-w-0 items-center gap-1 text-sm"}>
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
