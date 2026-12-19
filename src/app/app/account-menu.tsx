"use client";
/* eslint-disable @next/next/no-img-element -- private, authenticated avatar served by our own route */

import { BookOpen, ChevronsUpDown, CircleUser, LifeBuoy, LogOut, Settings, SlidersHorizontal, UsersRound } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { cx, Icon } from "@/components/ui";

export function Avatar({ userId, name, hasAvatar, size = 36 }: { userId: string; name: string; hasAvatar: boolean; size?: number }) {
  return hasAvatar ? (
    <img src={`/api/app/images/avatar/${userId}`} alt="" width={size} height={size} className="shrink-0 rounded-full object-cover" style={{ width: size, height: size }} />
  ) : (
    <span aria-hidden className="grid shrink-0 place-items-center rounded-full bg-brand-green font-semibold text-white" style={{ width: size, height: size, fontSize: size * 0.4 }}>
      {(name.trim()[0] ?? "?").toUpperCase()}
    </span>
  );
}

type Item = { label: string; href?: string; icon: typeof Settings; onSelect?: () => void };

/**
 * The account card at the foot of the sidebar. Opens upward so it never runs off the screen.
 * Keyboard: Enter/Space/↑ open; ↑/↓ move; Esc closes and returns focus.
 */
export function AccountMenu(p: { userId: string; name: string; email: string; role: string | null; hasAvatar: boolean; canTeam: boolean; contactEmail: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const btn = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const id = useId();
  const signOut = async () => {
    await fetch("/api/auth/sign-out", { method: "POST", headers: { "content-type": "application/json" }, body: "{}" }).catch(() => undefined);
    router.replace("/sign-in");
    router.refresh();
  };
  const items: Item[] = [
    { label: "My account", href: "/app/settings/profile", icon: CircleUser },
    { label: "Account settings", href: "/app/settings/preferences", icon: SlidersHorizontal },
    { label: "Workspace settings", href: "/app/settings", icon: Settings },
    ...(p.canTeam ? [{ label: "Manage team", href: "/app/settings/team", icon: UsersRound }] : []),
    { label: "Documentation", href: "/app/help", icon: BookOpen },
    { label: "Help & support", href: `mailto:${p.contactEmail}`, icon: LifeBuoy },
    { label: "Sign out", icon: LogOut, onSelect: () => void signOut() },
  ];
  const els = () => [...(list.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])];
  const close = (focus = true) => {
    setOpen(false);
    if (focus) btn.current?.focus();
  };
  useEffect(() => {
    if (!open) return;
    els()[0]?.focus();
    const down = (e: PointerEvent) => {
      if (!list.current?.contains(e.target as Node) && !btn.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", down);
    return () => document.removeEventListener("pointerdown", down);
  }, [open]);
  const onKey = (e: React.KeyboardEvent) => {
    const all = els();
    const i = all.indexOf(document.activeElement as HTMLElement);
    if (e.key === "Tab") return setOpen(false);
    const to = e.key === "ArrowDown" ? i + 1 : e.key === "ArrowUp" ? i - 1 : e.key === "Home" ? 0 : e.key === "End" ? all.length - 1 : null;
    if (to !== null) {
      e.preventDefault();
      all[(to + all.length) % all.length]?.focus();
    } else if (e.key === "Escape") {
      e.preventDefault();
      close();
    }
  };
  const cls = "flex w-full items-center gap-2.5 px-3 py-2 text-left text-sm outline-none hover:bg-surface focus-visible:bg-surface";
  return (
    <div className="relative">
      <button
        ref={btn}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={() => setOpen((o) => !o)}
        onKeyDown={(e) => {
          if (e.key === "ArrowUp") {
            e.preventDefault();
            setOpen(true);
          }
        }}
        className="flex w-full items-center gap-2.5 rounded-lg px-2 py-2 text-left hover:bg-surface"
      >
        <Avatar userId={p.userId} name={p.name || p.email} hasAvatar={p.hasAvatar} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold">{p.name || p.email}</span>
          <span className="block truncate text-xs text-muted">{p.email}</span>
          <span className="sr-only">, account menu</span>
        </span>
        <Icon icon={ChevronsUpDown} className="h-4 w-4 text-muted" />
      </button>
      {open && (
        <div ref={list} id={id} role="menu" aria-label="Account" onKeyDown={onKey} className="absolute bottom-full left-0 right-0 z-40 mb-2 rounded-lg border border-line bg-white py-1 shadow-overlay">
          <div className="border-b border-line px-3 pb-2.5 pt-2">
            <p className="truncate text-sm font-semibold">{p.name || p.email}</p>
            <p className="truncate text-xs text-muted">{p.email}</p>
            {p.role && <p className="mt-1 inline-block rounded bg-brand-green-tint px-1.5 py-0.5 text-[11px] font-semibold text-brand-green-hover">{p.role}</p>}
          </div>
          {items.map((i) =>
            i.href ? (
              i.href.startsWith("mailto:") ? (
                <a key={i.label} href={i.href} role="menuitem" tabIndex={-1} className={cls} onClick={() => close(false)}>
                  <Icon icon={i.icon} className="h-4 w-4 text-muted" />
                  {i.label}
                </a>
              ) : (
                <Link key={i.label} href={i.href} role="menuitem" tabIndex={-1} className={cls} onClick={() => close(false)}>
                  <Icon icon={i.icon} className="h-4 w-4 text-muted" />
                  {i.label}
                </Link>
              )
            ) : (
              <button key={i.label} type="button" role="menuitem" tabIndex={-1} className={cx(cls, "border-t border-line")} onClick={() => (close(false), i.onSelect?.())}>
                <Icon icon={i.icon} className="h-4 w-4 text-muted" />
                {i.label}
              </button>
            ),
          )}
        </div>
      )}
    </div>
  );
}
