"use client";

import { Menu as MenuIcon } from "lucide-react";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Drawer, Icon } from "@/components/ui";

/**
 * Customer app shell (W0). Desktop (lg, ≥1024px): the sidebar is a fixed column beside the content;
 * `topBarEnd` (credits, account) sits at the top right with no bar behind it (founder, 2026-12-18). Tablet and phone: a top bar with the menu button, the brand
 * and `topBarEnd`; the same sidebar opens in a Drawer (focus trapped, Esc closes) and closes itself
 * after navigation. `sidebar` is rendered twice (desktop column, drawer), so it must not contain unique ids.
 */
export function AppShell({ sidebar, brand, topBarEnd, children }: { sidebar: React.ReactNode; brand: React.ReactNode; topBarEnd?: React.ReactNode; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  // Close the drawer after navigating (adjusting state during render, no effect cascade).
  const [lastPath, setLastPath] = useState(pathname);
  if (pathname !== lastPath) {
    setLastPath(pathname);
    if (open) setOpen(false);
  }
  // A drawer left open while the window grows to desktop width closes itself.
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    const onChange = () => mq.matches && setOpen(false);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  return (
    <div className="min-h-screen bg-white lg:flex">
      <aside aria-label="Product navigation" className="hidden shrink-0 flex-col gap-5 overflow-y-auto border-e border-line bg-[linear-gradient(#fbfcfb,#f6f8f7)] px-4 pt-5 lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-[264px]">
        {sidebar}
      </aside>
      <header className="sticky top-0 z-20 flex h-14 items-center gap-2 border-b border-line bg-white px-3 lg:hidden">
        <button type="button" onClick={() => setOpen(true)} aria-label="Open navigation" aria-expanded={open} className="flex h-10 w-10 items-center justify-center rounded text-ink hover:bg-surface">
          <Icon icon={MenuIcon} size={20} />
        </button>
        <div className="min-w-0 flex-1">{brand}</div>
        {topBarEnd}
      </header>
      <Drawer open={open} onClose={() => setOpen(false)} title="Navigation" side="start" hideTitle width="w-[min(18rem,calc(100vw-3rem))]">
        <div className="flex min-h-full flex-col gap-5">{sidebar}</div>
      </Drawer>
      <div className="flex min-w-0 flex-1 flex-col">
        {topBarEnd && <div className="relative z-10 hidden h-14 shrink-0 items-center justify-end px-10 lg:flex">{topBarEnd}</div>}
        <main className="min-w-0 flex-1 px-4 py-6 sm:px-5 sm:py-8 lg:px-10 lg:pt-0">{children}</main>
      </div>
    </div>
  );
}
