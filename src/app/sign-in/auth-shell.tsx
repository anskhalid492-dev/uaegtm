// Log in and sign up (C-103, refined C-104): a premium split layout in the approved palette around the existing
// secure email-link / Google form. Outfit for headlines, IBM Plex Sans for text (the website + app pairing).
// Copy comes from the content inventory. The app's colour variables are remapped to the approved palette for
// these pages only, so the shared Button/Input/Notice components match. UI only: no auth logic lives here.
import type { LucideIcon } from "lucide-react";
import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { outfit } from "@/app/fonts";
import { cx, Logo } from "@/components/ui";
import type { PageCopy } from "@/lib/marketing/inventory";

const PALETTE = {
  "--color-brand-green": "#244B3B",
  "--color-brand-green-hover": "#1A3A2D",
  "--color-brand-green-tint": "#DCE5D5",
  "--color-forest": "#244B3B",
  "--color-forest-hover": "#1A3A2D",
  "--color-mint": "#EBF0E6",
  "--color-mint-line": "#DCE5D5",
  "--color-ink": "#30342D",
  "--color-muted": "#596055",
  "--color-subtle": "#7D8278",
  "--color-surface": "#F5EFE3",
  "--color-line": "#E2DCCF",
  "--color-line-strong": "#CFC8B8",
} as CSSProperties;

const HEAD = "font-[family-name:var(--font-outfit)] font-semibold tracking-[-0.025em]";

export type Benefit = { icon: LucideIcon; text: string };

export function AuthShell({ copy, home, benefits, heading, intro, switcher, children }: {
  copy: PageCopy;
  home: string;
  benefits: Benefit[];
  /** The card's own heading and line (the page H1 is the panel headline). */
  heading: string;
  intro: string;
  switcher: ReactNode;
  children: ReactNode;
}) {
  return (
    <main className={cx(outfit.variable, "flex min-h-screen flex-col bg-cream font-sans text-black lg:grid lg:grid-cols-[minmax(0,1.08fr)_minmax(0,1fr)]")} style={PALETTE}>
      {/* Brand panel */}
      <section className="relative isolate overflow-hidden bg-olive text-cream lg:min-h-screen">
        <Lattice />
        <PanelSkyline />
        <div className="relative flex h-full flex-col px-6 pb-8 pt-6 sm:px-10 sm:pb-10 lg:px-16 lg:pb-44 lg:pt-12">
          <Link href={home} aria-label="UAEGTM home" className="inline-block self-start rounded-sm">
            <Logo size={22} tone="dark" />
          </Link>
          <div className="mt-8 max-w-[33rem] sm:mt-12 lg:my-auto lg:pt-10">
            <h1 className={cx(HEAD, "text-[30px] leading-[1.08] sm:text-[44px] lg:text-[54px]")}>{copy.h1}</h1>
            <p className="mt-4 max-w-[30rem] text-[15px] leading-7 text-sage sm:mt-5 sm:text-[17px]">{copy.tagline}</p>
            <ul className="mt-6 space-y-2.5 sm:mt-9 sm:space-y-4">
              {benefits.map(({ icon: Icon, text }) => (
                <li key={text} className="flex items-center gap-3.5 text-[14px] font-medium sm:text-[15px]">
                  <span aria-hidden className="flex size-8 shrink-0 items-center justify-center rounded-md border border-sage/25 bg-sage/10 text-sage sm:size-9">
                    <Icon size={17} strokeWidth={1.75} />
                  </span>
                  {text}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Form */}
      <section className="flex flex-1 items-start justify-center px-4 py-8 sm:items-center sm:px-8 sm:py-12 lg:min-h-screen lg:px-14">
        <div className="w-full max-w-[27rem]">
          <div className="rounded-xl border border-black/[0.08] bg-white px-6 py-7 shadow-[0_1px_2px_rgb(48_52_45/0.05),0_28px_56px_-32px_rgb(48_52_45/0.38)] sm:px-9 sm:py-9">
            <h2 className={cx(HEAD, "text-[26px] leading-tight text-black")}>{heading}</h2>
            <p className="mt-2 text-[15px] leading-6 text-cream-muted">{intro}</p>
            <div aria-hidden className="mt-6 h-px bg-black/[0.07]" />
            <div className="mt-6">{children}</div>
          </div>
          <p className="mt-6 text-center text-[14px] text-cream-muted">{switcher}</p>
        </div>
      </section>
    </main>
  );
}

/** Eight-point star lattice, the geometry of UAE screens and courtyards, as a barely-there texture. */
function Lattice() {
  return (
    <svg aria-hidden className="pointer-events-none absolute inset-0 -z-10 h-full w-full opacity-[0.07]">
      <defs>
        <pattern id="auth-lattice" width="56" height="56" patternUnits="userSpaceOnUse">
          <g fill="none" stroke="var(--color-sage)" strokeWidth="1">
            <rect x="16" y="16" width="24" height="24" />
            <rect x="16" y="16" width="24" height="24" transform="rotate(45 28 28)" />
            <path d="M0 28h11M45 28h11M28 0v11M28 45v11" />
          </g>
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#auth-lattice)" />
    </svg>
  );
}

/** Architectural city line along the bottom of the panel, in two quiet sage tones (decorative). */
function PanelSkyline() {
  return (
    <svg aria-hidden viewBox="0 0 700 160" preserveAspectRatio="xMidYMax slice" className="pointer-events-none absolute inset-x-0 bottom-0 -z-10 hidden h-[170px] w-full lg:block">
      <g fill="var(--color-sage)" opacity="0.10">
        <rect x="0" y="96" width="36" height="64" />
        <rect x="80" y="72" width="26" height="88" />
        <rect x="262" y="84" width="30" height="76" />
        <rect x="408" y="92" width="34" height="68" />
        <rect x="612" y="80" width="30" height="80" />
      </g>
      <g fill="var(--color-sage)" opacity="0.2">
        <rect x="40" y="80" width="34" height="80" />
        <path fillRule="evenodd" d="M118 160v-12h76v12ZM156 86c26 0 44 14 44 34s-18 34-44 34-44-14-44-34 18-34 44-34Zm0 17c-15 0-26 8-26 17s11 17 26 17 26-8 26-17-11-17-26-17Z" />
        <rect x="214" y="66" width="32" height="94" />
        <path d="M300 160V98h11V64h8V36h5V10h2l1-10 1 10h2v26h5v28h8v34h11v62Z" />
        <rect x="362" y="90" width="28" height="70" />
        <path d="M454 160V62c30 14 46 56 48 98Z" />
        <path d="M450 160V52h4v108Z" />
        <rect x="520" y="78" width="32" height="82" />
        <path d="M566 160c-3-38 5-72 2-104 6-6 13-6 19 0-3 32 5 66 2 104Z" />
        <rect x="652" y="98" width="48" height="62" />
      </g>
    </svg>
  );
}
