"use client";

import { Logo, LogoSymbol } from "@/components/ui";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { ADMIN_NAV, adminHref, breadcrumbsFor } from "@/lib/admin/nav";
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

export function AdminShell({ email, appEnv, notifications, canSignOut, children }: Props) {
  const pathname = usePathname();
  const collapsed = useSyncExternalStore(subscribeCollapse, readCollapse, () => false);
  // The mobile drawer belongs to the page it was opened on, so navigating closes it.
  const [mobileOpenFor, setMobileOpenFor] = useState<string | null>(null);
  const mobileOpen = mobileOpenFor === pathname;
  const setMobileOpen = (open: boolean) => setMobileOpenFor(open ? pathname : null);
  const [searchOpen, setSearchOpen] = useState(false);
  const toggleCollapsed = () => writeCollapse(!collapsed);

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

  return (
    <div className="flex min-h-screen bg-white text-ink">
      {/* Hoist band: the one place brand red lives, after the UAE flag's red vertical bar. */}
      <div aria-hidden className="fixed inset-y-0 left-0 z-40 w-1.5 bg-brand-red" />

      {/* Mobile overlay */}
      {mobileOpen && (
        <button
          aria-label="Close navigation"
          className="fixed inset-0 z-30 bg-ink/30 lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      <aside
        aria-label="Admin navigation"
        className={`fixed inset-y-0 left-1.5 z-30 flex flex-col border-r border-line bg-surface transition-[width,transform] duration-200
          ${collapsed ? "lg:w-16" : "lg:w-62"} w-64
          ${mobileOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"}`}
      >
        <div className={`flex h-14 items-center border-b border-line px-4 ${collapsed ? "lg:justify-center lg:px-0" : ""}`}>
          <Link href="/admin" className="inline-flex items-center gap-2">
            <span className={collapsed ? "lg:hidden" : ""}>
              <Logo size={16} />
            </span>
            <span className={`hidden ${collapsed ? "lg:inline-flex" : ""}`}>
              <LogoSymbol size={22} title="UAEGTM Admin" />
            </span>
            <span className={`text-sm text-muted ${collapsed ? "lg:hidden" : ""}`}>Admin</span>
          </Link>
        </div>

        <nav className="flex-1 overflow-y-auto px-2 py-3">
          {ADMIN_NAV.map((section) => (
            <div key={section.label} className="mb-4">
              <p className={`px-2 pb-1 text-xs text-muted ${collapsed ? "lg:sr-only" : ""}`}>{section.label}</p>
              <ul>
                {section.items.map((item) => {
                  const href = adminHref(item.slug);
                  const active = item.slug ? pathname === href || pathname.startsWith(`${href}/`) : pathname === "/admin";
                  const planned = item.status === "planned";
                  return (
                    <li key={item.slug || "dashboard"}>
                      <Link
                        href={href}
                        title={collapsed ? `${item.label}${planned ? ` (planned, ${item.phase})` : ""}` : undefined}
                        aria-current={active ? "page" : undefined}
                        className={`group flex items-center gap-2 rounded px-2 py-1.5 text-sm
                          ${active ? "bg-brand-green-tint font-medium text-brand-green-hover" : planned ? "text-muted hover:bg-white hover:text-ink" : "text-ink hover:bg-white"}
                          ${collapsed ? "lg:justify-center" : ""}`}
                      >
                        <span
                          aria-hidden
                          className={`h-1.5 w-1.5 shrink-0 rounded-full ${planned ? "border border-line-strong" : active ? "bg-brand-green" : "bg-ink/40"}`}
                        />
                        <span className={`flex-1 truncate ${collapsed ? "lg:sr-only" : ""}`}>{item.label}</span>
                        {planned && <span className={`text-xs text-muted ${collapsed ? "lg:hidden" : ""}`}>Later</span>}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        <button
          type="button"
          onClick={toggleCollapsed}
          className="hidden border-t border-line px-4 py-3 text-left text-xs text-muted hover:text-ink lg:block"
          aria-expanded={!collapsed}
        >
          {collapsed ? "»" : "Collapse sidebar"}
        </button>
      </aside>

      <div className={`flex min-w-0 flex-1 flex-col pl-1.5 ${collapsed ? "lg:pl-[4.375rem]" : "lg:pl-[15.875rem]"}`}>
        <TopBar
          pathname={pathname}
          email={email}
          appEnv={appEnv}
          notifications={notifications}
          canSignOut={canSignOut}
          onMenu={() => setMobileOpen(true)}
          onSearch={() => setSearchOpen(true)}
        />
        <main className="mx-auto w-full max-w-[1280px] flex-1 px-5 py-6 lg:px-8">{children}</main>
      </div>

      {searchOpen && <CommandSearch onClose={() => setSearchOpen(false)} />}
    </div>
  );
}

const envStyles = {
  production: "border-brand-green text-brand-green-hover",
  staging: "border-ink text-ink",
  development: "border-dashed border-muted text-muted",
} as const;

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
    <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-line bg-white/95 px-4 backdrop-blur lg:px-8">
      <button type="button" onClick={onMenu} className="rounded px-2 py-1 text-sm lg:hidden" aria-label="Open navigation">
        Menu
      </button>
      <nav aria-label="Breadcrumb" className="min-w-0 flex-1">
        <ol className="flex items-center gap-1.5 truncate text-sm text-muted">
          {crumbs.map((c, i) => (
            <li key={i} className="flex items-center gap-1.5">
              {i > 0 && <span aria-hidden className="text-line-strong">/</span>}
              {c.href ? (
                <Link href={c.href} className="hover:text-ink">
                  {c.label}
                </Link>
              ) : (
                <span className={i === crumbs.length - 1 ? "text-ink" : ""} aria-current={i === crumbs.length - 1 ? "page" : undefined}>
                  {c.label}
                </span>
              )}
            </li>
          ))}
        </ol>
      </nav>

      <button
        type="button"
        onClick={onSearch}
        className="hidden items-center gap-6 rounded border border-line px-2.5 py-1.5 text-sm text-muted hover:border-line-strong sm:flex"
      >
        Search admin
        <kbd className="font-mono text-xs text-muted">⌘K</kbd>
      </button>

      <span className={`rounded border px-1.5 py-0.5 text-xs font-medium ${envStyles[appEnv]}`} title="Environment">
        {appEnv === "production" ? "Production" : appEnv === "staging" ? "Staging" : "Development"}
      </span>

      <NotificationsMenu notifications={notifications} />

      <span className="hidden max-w-48 truncate text-sm text-muted md:inline" title={email}>
        {email}
      </span>

      {canSignOut && (
        <form method="post" action="/api/admin/auth/logout">
          <button type="submit" className="rounded px-2 py-1 text-sm text-muted hover:text-ink">
            Sign out
          </button>
        </form>
      )}
    </header>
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
        className="relative rounded px-2 py-1 text-sm text-muted hover:text-ink"
      >
        Notifications
        {unread > 0 && (
          <span className="ml-1 rounded bg-danger px-1 text-xs font-medium text-white">{unread}</span>
        )}
      </button>
      {open && (
        <div role="dialog" aria-label="Notifications" className="absolute right-0 top-9 z-30 w-80 rounded border border-line bg-white shadow-lg">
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
