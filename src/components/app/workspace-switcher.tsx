"use client";
// Sidebar workspace switcher: current workspace, your role, switch, create, settings.
// Switching only records a preference; every server request re-checks membership.
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { cx, Notice, Spinner } from "@/components/ui";
import { act } from "./act";
import { SkylineArt } from "./skyline-art";

/** `logo`: the workspace logo's address when one is set (members only), else null for initials. */
export type SwitcherWorkspace = { id: string; name: string; initials: string; role: string; suspended: boolean; logo?: string | null };

export function WorkspaceAvatar({ initials, logo, className }: { initials: string; logo?: string | null; className?: string }) {
  return (
    <span aria-hidden className={cx("inline-flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded bg-ink text-xs font-semibold text-white", logo && "bg-white ring-1 ring-line", className)}>
      {/* eslint-disable-next-line @next/next/no-img-element -- a private, member-only image route; next/image can't proxy it */}
      {logo ? <img src={logo} alt="" className="h-full w-full object-cover" /> : initials}
    </span>
  );
}

export function WorkspaceSwitcher({ current, all, canCreate }: { current: SwitcherWorkspace; all: SwitcherWorkspace[]; canCreate: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const panelId = useId();
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !root.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  async function switchTo(id: string) {
    setBusy(id);
    setError(null);
    const r = await act({ action: "switch_workspace", workspaceId: id });
    setBusy(null);
    if (!r.ok) return setError(r.error);
    setOpen(false);
    router.replace("/app");
    router.refresh();
  }

  return (
    <div ref={root} className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((o) => !o)}
        className="relative flex w-full items-center gap-3 overflow-hidden rounded-lg border border-[#dceee3] bg-[linear-gradient(100deg,#fff_40%,#f2f8f4)] p-3 text-start hover:border-[#b9d8c5] focus-visible:outline-2 focus-visible:outline-brand-green"
      >
        <SkylineArt className="absolute bottom-0 end-9 h-10 w-28 text-[#7cc29a] opacity-70" />
        <WorkspaceAvatar initials={current.initials} logo={current.logo} className="relative h-10 w-10 rounded-md bg-[#0b5d2e] text-sm" />
        <span className="relative min-w-0 flex-1">
          <span className="block truncate text-[15px] font-semibold leading-tight">{current.name}</span>
          <span className="block text-[13px] text-muted">{current.role}</span>
        </span>
        <svg aria-hidden viewBox="0 0 16 16" className="relative h-4 w-4 text-muted">
          <path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.5" />
        </svg>
        <span className="sr-only">Switch workspace</span>
      </button>
      {open && (
        <div id={panelId} className="absolute inset-x-0 z-20 mt-1 rounded border border-line-strong bg-white py-1 shadow-lg">
          <p className="px-3 pb-1 pt-2 text-xs text-muted">Your workspaces</p>
          <ul>
            {all.map((w) => (
              <li key={w.id}>
                <button
                  type="button"
                  disabled={w.id === current.id || w.suspended || busy !== null}
                  aria-current={w.id === current.id ? "true" : undefined}
                  onClick={() => switchTo(w.id)}
                  className="flex w-full items-center gap-2.5 px-3 py-1.5 text-start text-sm hover:bg-surface disabled:cursor-default disabled:hover:bg-transparent"
                >
                  <WorkspaceAvatar initials={w.initials} logo={w.logo} className="h-6 w-6 text-[10px]" />
                  <span className="min-w-0 flex-1 truncate">{w.name}</span>
                  {busy === w.id ? <Spinner /> : w.id === current.id ? <span className="text-xs text-brand-green-hover">Current</span> : w.suspended ? <span className="text-xs text-muted">Suspended</span> : null}
                </button>
              </li>
            ))}
          </ul>
          {error && <Notice tone="error" className="mx-2 my-1">{error}</Notice>}
          <div className="mt-1 border-t border-line pt-1">
            <Link href="/app/settings" onClick={() => setOpen(false)} className="block px-3 py-1.5 text-sm hover:bg-surface">
              Workspace settings
            </Link>
            {canCreate && (
              <Link href="/app/workspaces/new" onClick={() => setOpen(false)} className="block px-3 py-1.5 text-sm hover:bg-surface">
                Create workspace
              </Link>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
