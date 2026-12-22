// Log in and sign up (C-103): the website's look (Outfit, approved palette) around the existing secure
// email-link / Google form. Copy comes from the content inventory. The app's colour variables are remapped
// to the approved palette for this page only, so the shared Button/Input/Notice components match it.
import { Check } from "lucide-react";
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
  "--color-surface": "#F5EFE3",
  "--color-line": "#E2DCCF",
  "--color-line-strong": "#CFC8B8",
} as CSSProperties;

export function AuthShell({ copy, home, points, switcher, children }: { copy: PageCopy; home: string; points: string[]; switcher: ReactNode; children: ReactNode }) {
  return (
    <main className={cx(outfit.variable, "site flex min-h-screen flex-col bg-cream text-black lg:grid lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]")} style={PALETTE}>
      {/* Brand panel */}
      <section className="relative overflow-hidden bg-olive px-6 pb-10 pt-7 text-cream sm:px-10 lg:flex lg:flex-col lg:px-14 lg:pb-14 lg:pt-10">
        <Link href={home} aria-label="UAEGTM home" className="relative z-10 inline-block">
          <Logo size={22} tone="dark" />
        </Link>
        <div className="relative z-10 mt-10 max-w-[34rem] lg:mt-auto lg:pb-40">
          <h1 className="display text-[38px] leading-[1.04] sm:text-[48px] lg:text-[62px]">{copy.h1}</h1>
          <p className="mt-5 max-w-[30rem] text-lg leading-8 text-sage">{copy.tagline}</p>
          <ul className="mt-8 hidden space-y-3 lg:block">
            {points.map((p) => (
              <li key={p} className="flex items-center gap-3 text-[15px] font-medium">
                <span aria-hidden className="flex size-6 items-center justify-center rounded-full bg-sage text-olive"><Check size={13} strokeWidth={3} /></span>
                {p}
              </li>
            ))}
          </ul>
        </div>
        <PanelSkyline />
      </section>

      {/* Form */}
      <section className="flex flex-1 items-center justify-center px-5 py-10 sm:px-8 lg:px-12">
        <div className="w-full max-w-[26rem]">
          <div className="rounded-[28px] border border-black/10 bg-white p-6 shadow-[0_30px_60px_-34px_rgb(48_52_45/0.45)] sm:p-8">
            {children}
          </div>
          <p className="mt-6 text-center text-sm text-cream-muted">{switcher}</p>
        </div>
      </section>
    </main>
  );
}

/** Decorative city line along the bottom of the panel, in sage on Olive Forest. */
function PanelSkyline() {
  return (
    <svg aria-hidden viewBox="0 0 700 160" preserveAspectRatio="xMidYMax slice" className="pointer-events-none absolute inset-x-0 bottom-0 h-[110px] w-full opacity-[0.22] lg:h-[180px]">
      <g fill="var(--color-sage)">
        <rect x="10" y="80" width="40" height="80" rx="2" />
        <rect x="58" y="56" width="30" height="104" rx="2" />
        <path fillRule="evenodd" d="M120 160v-14h80v14ZM160 76c28 0 48 16 48 38s-20 38-48 38-48-16-48-38 20-38 48-38Zm0 18c-16 0-28 9-28 20s12 20 28 20 28-9 28-20-12-20-28-20Z" />
        <rect x="222" y="70" width="34" height="90" rx="2" />
        <path d="M300 160V96h12V62h8V34h5V8h2l1-8 1 8h2v26h5v28h8v34h12v64Z" />
        <rect x="370" y="88" width="30" height="72" rx="2" />
        <path d="M430 160V60c32 14 50 58 52 100Z" />
        <path d="M426 160V50h4v110Z" />
        <rect x="500" y="74" width="36" height="86" rx="2" />
        <path d="M552 160c-3-40 5-76 2-110 7-6 14-6 21 0-3 34 5 70 2 110Z" />
        <rect x="596" y="96" width="44" height="64" rx="2" />
        <rect x="648" y="66" width="40" height="94" rx="2" />
      </g>
    </svg>
  );
}
