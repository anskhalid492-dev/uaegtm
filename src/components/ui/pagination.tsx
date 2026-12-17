import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { buttonClass } from "./button";
import { Icon } from "./icon";

type Nav = { href?: string; onClick?: () => void; enabled: boolean };

/**
 * Cursor-based paging ("Previous / Next" with a range description), matching the search API.
 * Give hrefs for server pages (keeps the URL shareable) or onClick for client lists.
 */
export function Pagination({ summary, previous, next }: { summary?: string; previous: Nav; next: Nav }) {
  const control = (n: Nav, label: string, icon: typeof ChevronLeft, after: boolean) => {
    const inner = (
      <>
        {!after && <Icon icon={icon} />}
        {label}
        {after && <Icon icon={icon} />}
      </>
    );
    const cls = buttonClass({ variant: "secondary", size: "sm" });
    if (!n.enabled)
      return (
        <span aria-disabled="true" className={`${cls} cursor-not-allowed opacity-50`}>
          {inner}
        </span>
      );
    return n.href ? (
      <Link href={n.href} className={cls}>
        {inner}
      </Link>
    ) : (
      <button type="button" onClick={n.onClick} className={cls}>
        {inner}
      </button>
    );
  };
  return (
    <nav aria-label="Pagination" className="flex flex-wrap items-center justify-between gap-3 text-sm">
      <span className="text-muted">{summary}</span>
      <div className="flex gap-2">
        {control(previous, "Previous", ChevronLeft, false)}
        {control(next, "Next", ChevronRight, true)}
      </div>
    </nav>
  );
}
