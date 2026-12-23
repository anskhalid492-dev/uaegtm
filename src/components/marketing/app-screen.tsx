// Shared parts of the app screens drawn on the website (C-110, C-112): the app page frame, filter chips,
// checkboxes and monograms, used by the homepage walkthrough. Static, inside the approved palette.
import { Check, Minus, X } from "lucide-react";
import type { ReactNode } from "react";
import { cx } from "@/components/ui";
import { APP_PALETTE } from "@/lib/design/approved-palette";
import { DemoTag } from "./kit";

export function Chip({ label, value, exclude }: { label: string; value: string; exclude?: boolean }) {
  return (
    <span className={cx("inline-flex h-7 items-center gap-1 rounded-full pl-2.5 pr-2 text-[11.5px] font-semibold", exclude ? "border border-dashed border-black/35 bg-white text-black" : "bg-sage text-olive-dark")}>
      {exclude && <Minus size={11} strokeWidth={3} aria-hidden />}
      <span className="font-medium">{label}:</span>
      {value}
      <X size={11} aria-hidden className="ml-0.5 opacity-50" />
    </span>
  );
}

export function Box({ on }: { on: boolean }) {
  return <span aria-hidden className={cx("flex size-3.5 shrink-0 items-center justify-center rounded-[4px] border", on ? "border-olive bg-olive text-cream" : "border-black/25 bg-white")}>{on && <Check size={9} strokeWidth={3.5} />}</span>;
}

export function Monogram({ name, round }: { name: string; round?: boolean }) {
  return <span aria-hidden className={cx("flex size-6 shrink-0 items-center justify-center bg-sage text-[11px] font-bold text-olive-dark", round ? "rounded-full" : "rounded-md")}>{name[0]}</span>;
}

/** An app page as the customer sees it (C-112): icon tile and page title, then the page itself. */
export function AppPage({ icon, title, label, action, children }: { icon: ReactNode; title: string; label: string; action?: ReactNode; children: ReactNode }) {
  return (
    <figure className="relative min-w-0" style={APP_PALETTE}>
      <div className="overflow-hidden rounded-[22px] border border-black/10 bg-white text-black shadow-[0_1px_0_rgb(255_255_255/0.9)_inset,0_2px_6px_-2px_rgb(48_52_45/0.12),0_44px_90px_-44px_rgb(48_52_45/0.6)]">
        <div className="flex items-center justify-between gap-3 border-b border-black/[0.08] bg-[linear-gradient(180deg,#FBF8F2,#fff)] px-5 py-4">
          <span className="flex min-w-0 items-center gap-3">
            <span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-black/10 bg-white text-olive shadow-[0_2px_6px_-2px_rgb(48_52_45/0.2)]">{icon}</span>
            <span className="truncate text-[18px] font-bold tracking-[-0.02em]">{title}</span>
          </span>
          {action ?? <DemoTag />}
        </div>
        {children}
      </div>
      <figcaption className="sr-only">{label}</figcaption>
    </figure>
  );
}
