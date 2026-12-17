"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cx } from "@/components/ui";

/** A navigation link that marks the current section (aria-current="page" plus a visible state). */
export function NavItem({ href, exact = false, icon, children }: { href: string; exact?: boolean; /** An `<Icon>` element (server components can pass elements, not icon functions). */ icon?: React.ReactNode; children: React.ReactNode }) {
  const pathname = usePathname();
  const active = exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cx("flex min-h-10 items-center gap-2.5 rounded px-2.5 text-sm font-medium lg:min-h-9", active ? "bg-white text-ink shadow-[inset_2px_0_0_var(--color-brand-green)]" : "text-ink hover:bg-white")}
    >
      {icon && <span className={cx("inline-flex", active ? "text-brand-green" : "text-muted")}>{icon}</span>}
      {children}
    </Link>
  );
}
