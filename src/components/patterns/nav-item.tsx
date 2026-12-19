"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cx } from "@/components/ui";

/** A navigation link that marks the current section (aria-current="page" plus a visible state). */
export function NavItem({
  href,
  exact = false,
  except,
  icon,
  tone = "default",
  children,
}: {
  href: string;
  exact?: boolean;
  /** Paths under `href` that belong to another menu item (e.g. Settings → Team has its own entry). */
  except?: string[];
  /** An `<Icon>` element (server components can pass elements, not icon functions). */
  icon?: React.ReactNode;
  /** "app": the customer sidebar's green current state (C-72); "default": the admin look. */
  tone?: "default" | "app";
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const inside = (p: string) => pathname === p || pathname.startsWith(`${p}/`);
  const active = exact ? pathname === href : inside(href) && !(except ?? []).some(inside);
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cx(
        tone === "app" ? "flex min-h-10 items-center gap-3 rounded-lg px-3 text-[15px] font-medium transition-colors motion-reduce:transition-none" : "flex min-h-10 items-center gap-2.5 rounded px-2.5 text-sm font-medium lg:min-h-9",
        tone === "app"
          ? active
            ? "bg-forest font-semibold text-white shadow-[0_6px_14px_-8px_rgb(11_107_58/0.7)]"
            : "text-[#2b302e] hover:bg-[#e9f3ed] hover:text-[#0b4f2b]"
          : active
            ? "bg-white text-ink shadow-[inset_2px_0_0_var(--color-brand-green)]"
            : "text-ink hover:bg-white",
      )}
    >
      {icon && <span className={cx("inline-flex", active ? (tone === "app" ? "text-white" : "text-brand-green") : tone === "app" ? "text-[#4a524e]" : "text-muted")}>{icon}</span>}
      {children}
    </Link>
  );
}
