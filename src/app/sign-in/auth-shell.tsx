// Log in and sign up (C-103, refined C-104): a premium split layout in the approved palette around the existing
// secure email-link / Google form. Outfit for headlines, IBM Plex Sans for text (the website + app pairing).
// Copy comes from the content inventory. The app's colour variables are remapped to the approved palette for
// these pages only, so the shared Button/Input/Notice components match. UI only: no auth logic lives here.
import type { LucideIcon } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { outfit } from "@/app/fonts";
import { cx, Logo } from "@/components/ui";
import { APP_PALETTE as PALETTE } from "@/lib/design/approved-palette";
import { EmiratesWall } from "./emirates-wall";
import type { PageCopy } from "@/lib/marketing/inventory";



const HEAD = "font-[family-name:var(--font-outfit)] font-semibold tracking-[-0.025em]";

export type Benefit = { icon?: LucideIcon; text: string };
/** A live price line for the sign-up panel; values come from the price service on the server. */
export type RateRow = { label: string; value: string };

export function AuthShell({ copy, home, benefits, rates, showcase = false, heading, intro, switcher, children }: {
  copy: PageCopy;
  home: string;
  benefits: Benefit[];
  /** Sign up: what things cost, read live (shown only when real prices are on). */
  rates?: { rows: RateRow[]; note: string } | null;
  /** Sign up: the panel shows the seven emirates as display type, then the headline and how paying works. */
  showcase?: boolean;
  /** The card's own heading and line (the page H1 is the panel headline). */
  heading: string;
  intro: string;
  switcher: ReactNode;
  children: ReactNode;
}) {
  return (
    <main className={cx(outfit.variable, "flex min-h-screen flex-col bg-cream font-sans text-black lg:grid lg:grid-cols-[minmax(0,1.08fr)_minmax(0,1fr)]")} style={PALETTE}>
      {/* Brand panel: the lattice and skyline are the original background; the content sits on a tighter grid. */}
      <section className="relative isolate overflow-hidden bg-olive text-cream lg:min-h-screen">
        <Lattice />
        <PanelSkyline />
        <div className="relative flex h-full flex-col px-6 pb-8 pt-6 sm:px-10 sm:pb-10 lg:px-16 lg:pb-48 lg:pt-12">
          <Link href={home} aria-label="UAEGTM home" className="inline-block self-start rounded-sm">
            <Logo size={22} tone="dark" />
          </Link>
          {showcase ? (
            <div className="mt-8 sm:mt-10 lg:my-auto lg:pt-6">
              <div className="hidden sm:block">
                <EmiratesWall />
              </div>
              <h1 className={cx(HEAD, "max-w-[34rem] text-[28px] leading-[1.1] sm:mt-10 sm:text-[32px] xl:text-[36px]")}>{copy.h1}</h1>
              <p className="mt-3 max-w-[30rem] text-[15px] leading-[1.6] text-sage/90 sm:text-[16px]">{copy.tagline}</p>
              <p className="mt-6 flex max-w-[34rem] flex-wrap gap-x-5 gap-y-2 text-[14px] text-cream/95">
                {["Search for free", "Preview before you pay", "Reveal only what you need"].map((t) => (
                  <span key={t} className="inline-flex items-center gap-2">
                    <span aria-hidden className="size-1.5 rounded-full bg-sage" />
                    {t}
                  </span>
                ))}
              </p>
              {rates && rates.rows.length > 1 && (
                <dl className="mt-3 flex max-w-[34rem] flex-wrap gap-x-5 gap-y-1 text-[13px] text-sage/85">
                  {rates.rows.slice(1).map((r) => (
                    <div key={r.label} className="flex gap-1.5">
                      <dt>{r.label}</dt>
                      <dd className="font-semibold text-cream">{r.value}</dd>
                    </div>
                  ))}
                </dl>
              )}
            </div>
          ) : (
          <div className="mt-8 max-w-[30rem] sm:mt-10 lg:my-auto lg:pt-6">
              <h1 className={cx(HEAD, "text-[28px] leading-[1.1] sm:text-[36px] lg:text-[42px] lg:leading-[1.06]")}>{copy.h1}</h1>
              <p className="mt-4 max-w-[27rem] text-[15px] leading-[1.65] text-sage/90 sm:text-[16px]">{copy.tagline}</p>
  
              {rates && rates.rows.length > 0 ? (
                <div className="mt-8 max-w-[26rem] rounded-lg border border-sage/20 bg-[rgb(16_40_30/0.35)] sm:mt-10">
                  <p className="border-b border-sage/15 px-4 py-2.5 text-[12.5px] font-medium text-sage/80">What it costs</p>
                  <dl className="divide-y divide-sage/15">
                    {rates.rows.map((r) => (
                      <div key={r.label} className="flex items-baseline justify-between gap-4 px-4 py-2.5">
                        <dt className="text-[14px] text-cream/90">{r.label}</dt>
                        <dd className={cx(HEAD, "text-[15px] tracking-[-0.01em] text-cream")}>{r.value}</dd>
                      </div>
                    ))}
                  </dl>
                  <p className="border-t border-sage/15 px-4 py-2.5 text-[12.5px] leading-5 text-sage/80">{rates.note}</p>
                </div>
              ) : (
                <ul className="mt-8 max-w-[26rem] divide-y divide-sage/15 border-y border-sage/15 sm:mt-10">
                  {benefits.map(({ text }) => (
                    <li key={text} className="flex items-start gap-3 py-3 text-[14.5px] leading-6 text-cream/95">
                      <svg aria-hidden viewBox="0 0 16 16" className="mt-[5px] size-3.5 shrink-0 text-sage" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M3 8.5l3.2 3L13 4.5" />
                      </svg>
                      {text}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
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
export function Lattice() {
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
export function PanelSkyline() {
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

