"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cx } from "@/components/ui";

/** A navigation link that marks the current section (aria-current="page" plus a visible state). */
export function NavItem({ href, exact = false, children }: { href: string; exact?: boolean; children: React.ReactNode }) {
  const pathname = usePathname();
  const active = exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cx("flex min-h-10 items-center rounded px-2.5 text-sm font-medium lg:min-h-9", active ? "bg-white text-ink shadow-[inset_2px_0_0_var(--color-brand-green)]" : "text-ink hover:bg-white")}
    >
      {children}
    </Link>
  );
}
