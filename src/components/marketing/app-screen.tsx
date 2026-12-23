// Shared parts of the app screens drawn on the website (C-108, C-109, C-110): the window frame, search box,
// filter chips, facet groups, "On file" markers and table cells. Used by the product heroes and the homepage
// walkthrough so every preview looks like the same product. Static, inside the approved palette.
import { Check, ChevronDown, Lock, Minus, Search, X } from "lucide-react";
import type { ReactNode } from "react";
import { cx, LogoSymbol } from "@/components/ui";
import { APP_PALETTE } from "@/lib/design/approved-palette";
import type { Facet } from "@/lib/marketing/hero-previews";
import { DemoTag } from "./kit";

const SHADOW = "shadow-[0_1px_0_rgb(255_255_255/0.9)_inset,0_2px_6px_-2px_rgb(48_52_45/0.12),0_40px_80px_-40px_rgb(48_52_45/0.55)]";

export function AppWindow({ section, label, children }: { section: string; label: string; children: ReactNode }) {
  return (
    <figure className="relative min-w-0" style={APP_PALETTE}>
      <div className={cx("overflow-hidden rounded-[20px] border border-black/10 bg-white text-black", SHADOW)}>
        <div className="flex items-center justify-between gap-3 border-b border-black/[0.08] bg-[#FBF8F2] px-4 py-2">
          <span className="flex items-center gap-2 text-[12.5px] font-semibold text-black"><LogoSymbol size={15} />{section}</span>
          <DemoTag />
        </div>
        {children}
      </div>
      <figcaption className="sr-only">{label}</figcaption>
    </figure>
  );
}

export function SearchBox({ value }: { value: string }) {
  return (
    <p className="flex h-9 items-center gap-2 rounded-lg border border-black/15 bg-white px-3 text-[13px] text-black ring-2 ring-olive/15">
      <Search size={14} aria-hidden className="shrink-0 text-olive" />
      <span className="truncate">{value}</span>
    </p>
  );
}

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

export function FacetBlock({ f }: { f: Facet }) {
  return (
    <div className="border-t border-black/[0.07] py-2.5 first:border-0 first:pt-0">
      <p className="flex items-center justify-between text-[11.5px] font-semibold text-black">{f.title}<ChevronDown size={12} aria-hidden className="text-cream-muted" /></p>
      <ul className="mt-1.5 space-y-1">
        {f.options.map(([o, on]) => <li key={o} className="flex items-center gap-2 text-[12px] text-black"><Box on={on} />{o}{on && <span className="sr-only"> (selected)</span>}</li>)}
      </ul>
    </div>
  );
}

export function OnFile({ on, what }: { on: boolean; what: string }) {
  return on ? (
    <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-black/10 px-2 py-0.5 text-[11px] font-medium text-cream-muted"><Lock size={10} aria-hidden />On file<span className="sr-only"> ({what})</span></span>
  ) : (
    <span className="text-[12px] text-cream-muted">—<span className="sr-only">No {what} on file</span></span>
  );
}

export const TH = "h-8 whitespace-nowrap px-3 text-start text-[11px] font-semibold text-cream-muted";
export const TD = "h-11 whitespace-nowrap px-3 align-middle";
export const ROW = { hover: "bg-[#FBF8F2]", selected: "bg-sage-faint" } as const;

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
