"use client";

import { Bell, ChevronDown, Menu as MenuIcon, PanelLeftClose, PanelLeftOpen, Search } from "lucide-react";
import { Breadcrumbs, Icon, Logo, LogoSymbol } from "@/components/ui";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { ADMIN_NAV, adminHref, breadcrumbsFor, menuChildren } from "@/lib/admin/nav";
import type { AdminNotification } from "@/lib/admin/notifications";
import { navigationSearchProvider, runSearch, type SearchResult } from "@/lib/admin/search";

type Props = {
  email: string;
  appEnv: "production" | "staging" | "development";
  notifications: AdminNotification[];
  /** Password sign-in: show "Sign out". (Cloudflare Access handles its own sessions.) */
  canSignOut: boolean;
  children: React.ReactNode;
};

const COLLAPSE_KEY = "uaegtm.admin.sidebarCollapsed";
const COLLAPSE_EVENT = "uaegtm:sidebar";

// Sidebar preference lives in localStorage (per browser). Storage can be
// unavailable, so every access is guarded.
function readCollapse(): boolean {
  try {
    return localStorage.getItem(COLLAPSE_KEY) === "1";
  } catch {
    return false;
  }
}
function writeCollapse(v: boolean) {
  try {
    localStorage.setItem(COLLAPSE_KEY, v ? "1" : "0");
  } catch {}
  window.dispatchEvent(new Event(COLLAPSE_EVENT));
}
function subscribeCollapse(cb: () => void) {
  window.addEventListener(COLLAPSE_EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(COLLAPSE_EVENT, cb);
    window.removeEventListener("storage", cb);
  };
}

// Which sidebar groups the admin has folded. Per browser; every access is guarded.
const GROUPS_KEY = "uaegtm.admin.foldedGroups";
function readFolded(): string {
  try {
    return localStorage.getItem(GROUPS_KEY) ?? "";
  } catch {
    return "";
  }
}
function toggleFolded(label: string) {
  const set = new Set(readFolded().split("|").filter(Boolean));
  if (set.has(label)) set.delete(label);
  else set.add(label);
  try {
    localStorage.setItem(GROUPS_KEY, [...set].join("|"));
  } catch {}
  window.dispatchEvent(new Event(COLLAPSE_EVENT));
}

const ENV_LABEL = { production: "Production", staging: "Staging", development: "Development" } as const;

/** Longest nav href that the current path sits in, so a parent and its child are never both "current". */
function currentHref(pathname: string): string {
  const hrefs = ADMIN_NAV.flatMap((s) => s.items.flatMap((i) => [adminHref(i.slug), ...menuChildren(i).map((c) => c.href)]));
  return hrefs.filter((h) => (h === "/admin" ? pathname === "/admin" : pathname === h || pathname.startsWith(`${h}/`))).sort((a, b) => b.length - a.length)[0] ?? "";
}

export function AdminShell({ email, appEnv, notifications, canSignOut, children }: Props) {
  const pathname = usePathname();
  const collapsed = useSyncExternalStore(subscribeCollapse, readCollapse, () => false);
  const foldedRaw = useSyncExternalStore(subscribeCollapse, readFolded, () => "");
  const folded = useMemo(() => new Set(foldedRaw.split("|").filter(Boolean)), [foldedRaw]);
  // The mobile drawer belongs to the page it was opened on, so navigating closes it.
  const [mobileOpenFor, setMobileOpenFor] = useState<string | null>(null);
  const mobileOpen = mobileOpenFor === pathname;
  const setMobileOpen = (open: boolean) => setMobileOpenFor(open ? pathname : null);
  const [searchOpen, setSearchOpen] = useState(false);
  const toggleCollapsed = () => writeCollapse(!collapsed);
  const current = currentHref(pathname);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const rail = collapsed ? "lg:w-[4.25rem]" : "lg:w-64";
  return (
    <div className="admin-ui flex min-h-screen text-ink">
      {mobileOpen && <button aria-label="Close navigation" className="fixed inset-0 z-30 bg-ink/40 lg:hidden" onClick={() => setMobileOpen(false)} />}

      <aside
        aria-label="Admin navigation"
        style={{ background: "var(--admin-rail)", color: "var(--admin-rail-text)" }}
        className={`fixed inset-y-0 left-0 z-30 flex w-72 flex-col transition-[width,transform] duration-200 ${rail}
          ${mobileOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"}`}
      >
        <div className={`flex h-16 shrink-0 items-center gap-2.5 px-5 ${collapsed ? "lg:justify-center lg:px-0" : ""}`}>
          <Link href="/admin" className="inline-flex items-center gap-2.5 rounded-sm">
            <span className={collapsed ? "lg:hidden" : ""}>
              <Logo size={17} tone="dark" />
            </span>
            <span className={`hidden ${collapsed ? "lg:inline-flex" : ""}`}>
              <LogoSymbol size={26} tone="dark" title="UAEGTM Admin" />
            </span>
          </Link>
          <span className={`rounded-sm px-1.5 py-0.5 text-[11px] font-medium leading-4 ${collapsed ? "lg:hidden" : ""}`} style={{ background: "var(--admin-rail-active)", color: "var(--admin-rail-text)" }}>
            Admin
          </span>
        </div>

        <nav className="admin-rail-scroll flex-1 overflow-y-auto px-3 pb-4 pt-1">
          {ADMIN_NAV.map((section) => {
            const isFolded = folded.has(section.label) && !collapsed;
            return (
              <div key={section.label} className="mt-3 first:mt-0">
                <button
                  type="button"
                  onClick={() => toggleFolded(section.label)}
                  aria-expanded={!isFolded}
                  className={`flex w-full items-center justify-between rounded px-2 py-1.5 text-[12px] font-medium tracking-[0.01em] hover:text-[var(--admin-rail-text)] ${collapsed ? "lg:sr-only" : ""}`}
                  style={{ color: "var(--admin-rail-muted)" }}
                >
                  {section.label}
                  <Icon icon={ChevronDown} size={14} className={`transition-transform ${isFolded ? "-rotate-90" : ""}`} />
                </button>
                {collapsed && <div aria-hidden className="mx-3 my-2 hidden border-t border-white/10 lg:block" />}
                <ul className={isFolded ? "hidden" : "mt-0.5 space-y-px"}>
                  {section.items.map((item) => {
                    const href = adminHref(item.slug);
                    const kids = menuChildren(item);
                    const inside = item.slug ? pathname === href || pathname.startsWith(`${href}/`) : pathname === "/admin";
                    const active = current === href || (inside && kids.length > 0);
                    const planned = item.status !== "available";
                    const tag = item.status === "deferred" ? "Deferred" : "Later";
                    return (
                      <li key={item.slug || "dashboard"}>
                        <Link
                          href={href}
                          aria-current={current === href ? "page" : undefined}
                          className={`admin-rail-link group relative flex items-center gap-2.5 rounded-md px-2.5 py-[7px] text-[13.5px] ${active ? "font-medium" : ""} ${collapsed ? "lg:justify-center lg:px-0" : ""}`}
                          data-active={active || undefined}
                          data-planned={planned || undefined}
                        >
                          {active && <span aria-hidden className="absolute inset-y-1.5 left-0 w-[3px] rounded-full" style={{ background: "#dce5d5" }} />}
                          <Icon icon={item.icon} size={17} className="shrink-0 opacity-90" />
                          <span className={`flex-1 truncate ${collapsed ? "lg:sr-only" : ""}`}>{item.label}</span>
                          {planned && (
                            <span className={`rounded-sm px-1 text-[11px] leading-4 ${collapsed ? "lg:hidden" : ""}`} style={{ color: "var(--admin-rail-muted)", border: "1px solid rgb(194 209 197 / 0.45)" }}>
                              {tag}
                            </span>
                          )}
                          {collapsed && (
                            <span role="tooltip" className="pointer-events-none absolute left-full z-50 ml-3 hidden whitespace-nowrap rounded-md bg-ink px-2 py-1 text-xs text-white shadow-[var(--shadow-overlay)] lg:group-hover:block lg:group-focus-visible:block">
                              {item.label}
                              {planned ? ` · ${tag}` : ""}
                            </span>
                          )}
                        </Link>
                        {kids.length > 0 && inside && !collapsed && (
                          <ul className="mb-1 ml-[1.375rem] mt-0.5 space-y-px border-l pl-2.5" style={{ borderColor: "rgb(194 209 197 / 0.3)" }}>
                            {kids.map((k) => (
                              <li key={k.href}>
                                <Link
                                  href={k.href}
                                  aria-current={current === k.href ? "page" : undefined}
                                  data-active={current === k.href || undefined}
                                  className="admin-rail-link block truncate rounded-md px-2.5 py-[5px] text-[13px]"
                                >
                                  {k.label}
                                </Link>
                              </li>
                            ))}
                          </ul>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </nav>

        <div className="shrink-0 border-t border-white/10 p-3">
          <div className={`flex items-center gap-2.5 rounded-md px-2 py-1.5 ${collapsed ? "lg:justify-center lg:px-0" : ""}`}>
            <Avatar email={email} />
            <div className={`min-w-0 flex-1 ${collapsed ? "lg:hidden" : ""}`}>
              <p className="truncate text-[13px] font-medium" title={email}>{email}</p>
              <p className="text-[12px]" style={{ color: "var(--admin-rail-muted)" }}>Platform administrator</p>
            </div>
          </div>
          {canSignOut && (
            <form method="post" action="/api/admin/auth/logout" className="sm:hidden">
              <button type="submit" className="admin-rail-link mt-1 flex w-full items-center rounded-md px-2.5 py-1.5 text-[12.5px]">Sign out</button>
            </form>
          )}
          <button
            type="button"
            onClick={toggleCollapsed}
            className="admin-rail-link mt-1 hidden w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-[12.5px] lg:flex"
            aria-expanded={!collapsed}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            <Icon icon={collapsed ? PanelLeftOpen : PanelLeftClose} size={16} />
            <span className={collapsed ? "lg:sr-only" : ""}>Collapse sidebar</span>
          </button>
        </div>
      </aside>

      <div className={`flex min-w-0 flex-1 flex-col ${collapsed ? "lg:pl-[4.25rem]" : "lg:pl-64"}`}>
        <TopBar
          pathname={pathname}
          email={email}
          appEnv={appEnv}
          notifications={notifications}
          canSignOut={canSignOut}
          onMenu={() => setMobileOpen(true)}
          onSearch={() => setSearchOpen(true)}
        />
        <main className="mx-auto w-full max-w-[1320px] flex-1 px-4 py-6 sm:px-6 lg:px-10 lg:py-8">{children}</main>
      </div>

      {searchOpen && <CommandSearch onClose={() => setSearchOpen(false)} />}
    </div>
  );
}

function Avatar({ email, light }: { email: string; light?: boolean }) {
  const initial = (email.trim()[0] ?? "A").toUpperCase();
  return (
    <span
      aria-hidden
      className="flex size-8 shrink-0 items-center justify-center rounded-full text-[13px] font-semibold"
      style={light ? { background: "#244b3b", color: "#f5efe3" } : { background: "#dce5d5", color: "#244b3b" }}
    >
      {initial}
    </span>
  );
}

function EnvBadge({ appEnv }: { appEnv: Props["appEnv"] }) {
  const prod = appEnv === "production";
  return (
    <span
      title="Environment"
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2 py-1 text-xs font-medium sm:px-2.5 ${prod ? "border-olive bg-olive text-cream" : appEnv === "staging" ? "border-warn/40 bg-warn-tint text-warn" : "border-dashed border-line-strong bg-white text-muted"}`}
    >
      <span aria-hidden className={`size-1.5 rounded-full ${prod ? "bg-sage" : appEnv === "staging" ? "bg-warn" : "bg-subtle"}`} />
      {ENV_LABEL[appEnv]}
    </span>
  );
}

function TopBar({
  pathname,
  email,
  appEnv,
  notifications,
  canSignOut,
  onMenu,
  onSearch,
}: {
  pathname: string;
  email: string;
  appEnv: Props["appEnv"];
  notifications: AdminNotification[];
  canSignOut: boolean;
  onMenu: () => void;
  onSearch: () => void;
}) {
  const crumbs = breadcrumbsFor(pathname);
  return (
    <header className="sticky top-0 z-20 flex h-16 items-center gap-1.5 border-b border-line bg-white/95 px-3 backdrop-blur sm:gap-3 sm:px-6 lg:px-10">
      <button type="button" onClick={onMenu} className="flex h-10 w-10 items-center justify-center rounded-md text-ink hover:bg-surface lg:hidden" aria-label="Open navigation">
        <Icon icon={MenuIcon} size={20} />
      </button>
      <div className="min-w-0 flex-1">
        <Breadcrumbs items={crumbs} />
      </div>

      <button
        type="button"
        onClick={onSearch}
        className="hidden h-9 w-64 items-center gap-2 rounded-md border border-line bg-surface/60 px-3 text-sm text-muted hover:border-line-strong md:flex"
      >
        <Icon icon={Search} size={15} />
        <span className="flex-1 text-left">Search admin</span>
        <kbd className="rounded border border-line bg-white px-1 font-mono text-[11px] text-muted">⌘K</kbd>
      </button>
      <button type="button" onClick={onSearch} aria-label="Search admin" className="flex h-9 w-9 items-center justify-center rounded-md text-muted hover:bg-surface hover:text-ink md:hidden">
        <Icon icon={Search} size={18} />
      </button>

      <EnvBadge appEnv={appEnv} />
      <NotificationsMenu notifications={notifications} />
      {/* On phones the profile lives at the bottom of the navigation drawer, so the page name keeps its room. */}
      <div className="hidden sm:block">
        <ProfileMenu email={email} canSignOut={canSignOut} />
      </div>
    </header>
  );
}

function ProfileMenu({ email, canSignOut }: { email: string; canSignOut: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative">
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-haspopup="dialog" aria-label="Administrator menu" className="flex items-center rounded-full hover:ring-2 hover:ring-line">
        <Avatar email={email} light />
      </button>
      {open && (
        <div role="dialog" aria-label="Administrator" className="menu-in absolute right-0 top-11 z-30 w-72 overflow-hidden rounded-lg border border-line bg-white shadow-[var(--shadow-overlay)]">
          <div className="flex items-center gap-3 px-4 py-3">
            <Avatar email={email} light />
            <div className="min-w-0">
              <p className="truncate text-sm font-medium">{email}</p>
              <p className="text-xs text-muted">Platform administrator</p>
            </div>
          </div>
          <div className="border-t border-line p-1.5 text-sm">
            <Link href="/admin/audit-logs" className="block rounded-md px-2.5 py-1.5 hover:bg-surface" onClick={() => setOpen(false)}>Audit logs</Link>
            <Link href="/admin/settings" className="block rounded-md px-2.5 py-1.5 hover:bg-surface" onClick={() => setOpen(false)}>General settings</Link>
            {canSignOut ? (
              <form method="post" action="/api/admin/auth/logout">
                <button type="submit" className="block w-full rounded-md px-2.5 py-1.5 text-left hover:bg-surface">Sign out</button>
              </form>
            ) : (
              <p className="px-2.5 py-1.5 text-xs text-muted">Signed in through Cloudflare Access on this environment.</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function NotificationsMenu({ notifications }: { notifications: AdminNotification[] }) {
  const [open, setOpen] = useState(false);
  const unread = notifications.filter((n) => !n.read).length;
  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="dialog"
        className="relative flex h-9 w-9 items-center justify-center rounded-md text-muted hover:bg-surface hover:text-ink"
      >
        <Icon icon={Bell} size={18} />
        <span className="sr-only">Notifications</span>
        {unread > 0 && (
          <span className="absolute -right-0.5 -top-0.5 min-w-4 rounded-full bg-danger px-1 text-center text-[10px] font-medium leading-4 text-white">{unread}<span className="sr-only"> unread</span></span>
        )}
      </button>
      {open && (
        <div role="dialog" aria-label="Notifications" className="menu-in absolute right-0 top-11 z-30 w-80 overflow-hidden rounded-lg border border-line bg-white shadow-[var(--shadow-overlay)]">
          {notifications.length === 0 ? (
            <p className="px-4 py-6 text-sm text-muted">
              No notifications. Backup failures and finished imports will show here once those features are built.
            </p>
          ) : (
            <ul className="max-h-96 divide-y divide-line overflow-y-auto">
              {notifications.map((n) => (
                <li key={n.id} className="px-4 py-3 text-sm">
                  <p className="font-medium">{n.title}</p>
                  {n.body && <p className="text-muted">{n.body}</p>}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

function CommandSearch({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const providers = useMemo(() => [navigationSearchProvider], []);

  useEffect(() => inputRef.current?.focus(), []);
  useEffect(() => {
    let cancelled = false;
    runSearch(providers, query).then((r) => {
      if (!cancelled) {
        setResults(r);
        setActive(0);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [query, providers]);

  const go = useCallback(
    (r: SearchResult | undefined) => {
      if (!r) return;
      onClose();
      router.push(r.href);
    },
    [onClose, router],
  );

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-ink/30 px-4 pt-24" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Search admin"
        className="w-full max-w-lg overflow-hidden rounded border border-line bg-white shadow-xl"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          if (e.key === "Escape") onClose();
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setActive((a) => Math.min(a + 1, results.length - 1));
          }
          if (e.key === "ArrowUp") {
            e.preventDefault();
            setActive((a) => Math.max(a - 1, 0));
          }
          if (e.key === "Enter") go(results[active]);
        }}
      >
        <input
          ref={inputRef}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search sections"
          aria-label="Search admin sections"
          className="w-full border-b border-line px-4 py-3 text-sm outline-none"
        />
        <ul role="listbox" className="max-h-80 overflow-y-auto py-1">
          {results.length === 0 ? (
            <li className="px-4 py-6 text-sm text-muted">No sections match “{query}”.</li>
          ) : (
            results.map((r, i) => (
              <li
                key={r.id}
                role="option"
                aria-selected={i === active}
                onMouseEnter={() => setActive(i)}
                onClick={() => go(r)}
                className={`flex cursor-pointer items-center justify-between px-4 py-2 text-sm ${i === active ? "bg-brand-green-tint" : ""}`}
              >
                <span>
                  {r.title}
                  {r.subtitle && <span className="ml-2 text-muted">{r.subtitle}</span>}
                </span>
                {r.badge && <span className="text-xs text-muted">{r.badge}</span>}
              </li>
            ))
          )}
        </ul>
        <p className="border-t border-line px-4 py-2 text-xs text-muted">
          Searching sections for now. Records become searchable as each data area is built.
        </p>
      </div>
    </div>
  );
}
