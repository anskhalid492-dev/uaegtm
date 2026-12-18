"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cx } from "@/components/ui";

/** A navigation link that marks the current section (aria-current="page" plus a visible state). */
export function NavItem({
  href,
  exact = false,
  icon,
  tone = "default",
  children,
}: {
  href: string;
  exact?: boolean;
  /** An `<Icon>` element (server components can pass elements, not icon functions). */
  icon?: React.ReactNode;
  /** "app": the customer sidebar's green current state (C-72); "default": the admin look. */
  tone?: "default" | "app";
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const active = exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cx(
        tone === "app" ? "flex min-h-10 items-center gap-3 rounded-md px-3 text-[15px] font-medium" : "flex min-h-10 items-center gap-2.5 rounded px-2.5 text-sm font-medium lg:min-h-9",
        tone === "app"
          ? active
            ? "bg-brand-green-tint font-semibold text-[#0b5d2e] shadow-[inset_3px_0_0_var(--color-brand-green)]"
            : "text-[#2b302e] hover:bg-[#eef2f0]"
          : active
            ? "bg-white text-ink shadow-[inset_2px_0_0_var(--color-brand-green)]"
            : "text-ink hover:bg-white",
      )}
    >
      {icon && <span className={cx("inline-flex", active ? "text-brand-green" : tone === "app" ? "text-[#4a524e]" : "text-muted")}>{icon}</span>}
      {children}
    </Link>
  );
}
