// "How UAEGTM works" (C-145, replaces C-110/C-112): four stages from a market to a list a team can work, each
// beside a real app screen captured from UAEGTM on synthetic data (public/marketing/how). Text lives in
// WALKTHROUGH (home.ts). Every link is a real route; no credit prices (O-03); missing information is described as
// a listing gap, never as proof of need. Used on the homepage and, with their own title, the industry,
// professional and location pages.
import { ArrowDown, ArrowRight } from "lucide-react";
import type { ReactNode } from "react";
import { cx } from "@/components/ui";
import { WALKTHROUGH, type WalkLink, type WalkStep } from "@/lib/marketing/home";
import { Eyebrow, H2, Mark, Painted, WRAP } from "./kit";

type Shot = { src: string; sm: string; w: number; h: number; smW: number; smH: number; alt: string; route: string };
type Overlay = { src: string; w: number; h: number; alt: string; side: "left" | "right" };

/** The real screens, one per stage, plus the second screen that overlaps stages 02 and 04 on wider screens. */
const SHOTS: { main: Shot; overlay?: Overlay }[] = [
  { main: { src: "/marketing/how/market.webp", sm: "/marketing/how/market-sm.webp", w: 1640, h: 1256, smW: 1000, smH: 887, route: "Find local businesses", alt: "UAEGTM local business search filtered to Dubai with the keyword fitness: an exact count of 85 businesses, category and emirate filters, and a results table with category, emirate and website columns (synthetic data)" } },
  {
    main: { src: "/marketing/how/discover.webp", sm: "/marketing/how/discover-sm.webp", w: 1640, h: 1256, smW: 1000, smH: 675, route: "Find companies", alt: "UAEGTM company search with industry and company size filters, and a table of companies with industry, employees, headquarters and people columns (synthetic data)" },
    overlay: { src: "/marketing/how/discover-profile.webp", w: 1000, h: 582, side: "left", alt: "A local business profile: name, category, emirate and rating, with the phone number masked and locked, and Instagram and LinkedIn marked as on file (synthetic data)" },
  },
  { main: { src: "/marketing/how/opportunity.webp", sm: "/marketing/how/opportunity-sm.webp", w: 1640, h: 1256, smW: 1000, smH: 783, route: "Opportunity Finder", alt: "UAEGTM Opportunity Finder with the filters Has: Instagram and Doesn't have: Website, listing 24 businesses with their category, location and the channels on file (synthetic data)" } },
  {
    main: { src: "/marketing/how/workflow.webp", sm: "/marketing/how/workflow-sm.webp", w: 1640, h: 837, smW: 1000, smH: 783, route: "Saved lists", alt: "A UAEGTM saved list named Dubai logistics, decision-makers, shared with the workspace, holding five people with their roles (synthetic data)" },
    overlay: { src: "/marketing/how/workflow-export.webp", w: 900, h: 1075, side: "right", alt: "The UAEGTM export window: selected records, which contact details to include, and export to a CSV file, before anything is confirmed (synthetic data)" },
  },
];

type Tone = "cream" | "white" | "olive";
const TONES: Tone[] = ["white", "cream", "olive", "white"];
const SURFACE: Record<Tone, string> = { cream: "bg-cream", white: "bg-white", olive: "bg-olive text-cream" };

function go(l: WalkLink, href: (p: string) => string) {
  return l.app ? href(l.path) : l.path;
}

function Screen({ i }: { i: number }) {
  const { main, overlay } = SHOTS[i];
  return (
    <figure className="min-w-0">
      <div className={cx("relative", overlay && (overlay.side === "left" ? "lg:pl-[10%]" : "lg:pr-[14%]"), overlay && "lg:pb-[12%]")}>
      <div className="overflow-hidden rounded-[18px] border border-black/10 bg-white shadow-[0_30px_60px_-38px_rgb(48_52_45/0.55)]">
        <p className="flex items-center gap-2 border-b border-black/[0.07] bg-[#FBF8F2] px-4 py-2.5 text-[12px] font-semibold text-cream-muted">
          <span aria-hidden className="size-2 rounded-full bg-olive" />
          UAEGTM app<span aria-hidden className="text-black/25">/</span><span className="text-black">{main.route}</span>
        </p>
        <picture>
          <source media="(max-width: 639px)" srcSet={main.sm} width={main.smW} height={main.smH} />
          {/* Real app screens captured on synthetic data; static files, sized to avoid layout shift. */}
          <img src={main.src} alt={main.alt} width={main.w} height={main.h} loading="lazy" decoding="async" className="block h-auto w-full" />
        </picture>
      </div>
      {overlay && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={overlay.src}
          alt={overlay.alt}
          width={overlay.w}
          height={overlay.h}
          loading="lazy"
          decoding="async"
          className={cx(
            "absolute bottom-0 hidden h-auto rounded-2xl border border-black/10 bg-white shadow-[0_28px_50px_-24px_rgb(48_52_45/0.6)] lg:block",
            overlay.side === "left" ? "left-0 w-[46%]" : "right-0 w-[34%]",
          )}
        />
      )}
      </div>
      <figcaption className="mt-3 flex flex-wrap items-center gap-2 text-[12.5px]">
        <span className="rounded-full border border-current/30 px-2 py-0.5 font-semibold">Demonstration data</span>
        <span className="opacity-75">A real UAEGTM screen with synthetic records.</span>
      </figcaption>
    </figure>
  );
}

function Stage({ s, i, href }: { s: WalkStep; i: number; href: (p: string) => string }) {
  const tone = TONES[i];
  const dark = tone === "olive";
  const flip = i % 2 === 1;
  const next = WALKTHROUGH[i + 1];
  return (
    <section id={`step-${s.n}`} aria-labelledby={`step-${s.n}-title`} className={cx("scroll-mt-20 py-16 md:py-24", SURFACE[tone])}>
      <div className={cx(WRAP, "grid gap-10 lg:items-center lg:gap-16", flip ? "lg:grid-cols-[minmax(0,1.35fr)_minmax(0,0.65fr)]" : "lg:grid-cols-[minmax(0,0.65fr)_minmax(0,1.35fr)]")}>
        <div className={cx("min-w-0", flip && "lg:order-2")}>
          <p className="flex items-baseline gap-4">
            <span aria-hidden className={cx("display text-[64px] leading-none md:text-[84px]", dark ? "text-sage" : "text-olive")}>{s.n}</span>
            <span className={cx("text-[13px] font-semibold", dark ? "text-sage" : "text-olive")}><span className="sr-only">Stage {s.n}: </span>{s.name}</span>
          </p>
          <h3 id={`step-${s.n}-title`} className={cx("display mt-4 max-w-[17ch] text-balance text-[32px] leading-[1.08] md:text-[42px]", dark ? "text-cream" : "text-black")}><Painted text={s.title} mark={s.mark} dark={dark} /></h3>
          <p className={cx("mt-5 max-w-[30rem] text-[17px] leading-7", dark ? "text-cream/90" : "text-black/80")}>{s.body}</p>
          <p className={cx("mt-5 max-w-[30rem] border-l-2 pl-4 text-[15px] leading-6", dark ? "border-sage/50 text-cream/75" : "border-olive/30 text-cream-muted")}>{s.instead}</p>
          {s.note && <p className={cx("mt-4 max-w-[30rem] rounded-xl px-4 py-3 text-[14px] leading-6", dark ? "bg-white/10 text-cream" : "bg-sage-faint text-olive-dark")}>{s.note}</p>}
          <div className="mt-6">
            <p className={cx("text-[13px] font-semibold", dark ? "text-cream/80" : "text-black")}>{s.n === "01" || s.n === "03" ? "Try a search" : "Go further"}</p>
            <ul className="mt-2.5 flex flex-wrap gap-2">
              {s.examples.map((e) => (
                <li key={e.label}>
                  <a href={go(e, href)} className={cx("inline-flex items-center rounded-full px-3.5 py-1.5 text-[13.5px] font-semibold transition-colors", dark ? "bg-white/10 text-cream hover:bg-white/20" : "border border-black/12 bg-white text-black hover:border-olive hover:text-olive")}>{e.label}</a>
                </li>
              ))}
            </ul>
          </div>
          <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
            <a href={go(s.link, href)} className={cx("pill pill-lg", dark ? "pill-sage" : "pill-olive")}>{s.link.label}<ArrowRight size={17} aria-hidden /></a>
            {next && <a href={`#step-${next.n}`} className={cx("inline-flex items-center gap-1.5 text-[14px] font-semibold underline underline-offset-4", dark ? "text-cream decoration-sage/60" : "text-black decoration-olive/40")}>Next: {next.name.toLowerCase()}<ArrowDown size={15} aria-hidden /></a>}
          </div>
        </div>
        <div className={cx("min-w-0", flip && "lg:order-1")}><Screen i={i} /></div>
      </div>
    </section>
  );
}

/** `title` gives other pages their own heading (industry pages, C-118); `home` only changes the intro line. */
export function HowItWorks({ href, signUp, title, home = true }: { href: (path: string) => string; signUp: string; title?: ReactNode; home?: boolean }) {
  return (
    <div id="how" className="scroll-mt-20">
      <section aria-labelledby="how-title" className="bg-cream pb-14 pt-20 md:pb-16 md:pt-28">
        <div className={cx(WRAP, "grid gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] lg:items-end")}>
          <div>
            <Eyebrow>How UAEGTM works</Eyebrow>
            <h2 id="how-title" className={cx(H2, "mt-5 max-w-[18ch] text-balance")}>{title ?? <>Know who to target. <Mark>Know where to start.</Mark></>}</h2>
          </div>
          <p className="max-w-[30rem] text-[17px] leading-8 text-cream-muted lg:pb-2">
            {home ? "Four stages, from the UAE market you want to reach to a shared list of businesses and decision-makers. " : "The same four stages, from the market you want to reach to a shared list. "}
            Searching and profiles are free; credits only pay for the contact details you choose.
          </p>
        </div>
        <ol aria-label="The four stages" className={cx(WRAP, "mt-12 grid gap-px overflow-hidden rounded-2xl border border-black/10 bg-black/10 sm:grid-cols-4")}>
          {WALKTHROUGH.map((s) => (
            <li key={s.n} className="bg-cream">
              <a href={`#step-${s.n}`} className="group flex h-full items-center gap-3 px-5 py-4 transition-colors hover:bg-white sm:flex-col sm:items-start sm:gap-2 sm:py-5">
                <span className="font-mono text-[12.5px] tabular-nums text-olive">{s.n}</span>
                <span className="text-[15px] font-semibold leading-5 text-black group-hover:text-olive">{s.name}</span>
              </a>
            </li>
          ))}
        </ol>
      </section>

      {WALKTHROUGH.map((s, i) => <Stage key={s.n} s={s} i={i} href={href} />)}

      <section aria-labelledby="how-cta" className="bg-cream py-16 md:py-20">
        <div className={cx(WRAP, "grid gap-8 rounded-[28px] bg-black px-7 py-12 text-cream md:px-12 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)] lg:items-end")}>
          <div>
            <h3 id="how-cta" className="display max-w-[20ch] text-balance text-[32px] leading-tight md:text-[44px]">Your next UAE market starts with <Mark dark>knowing where to look.</Mark></h3>
            <p className="mt-5 max-w-[34rem] text-[17px] leading-7 text-cream/80">Run your first search, open as many profiles as you need and build your first list before you spend a single credit.</p>
          </div>
          <div className="flex flex-wrap gap-3 lg:justify-end">
            <a href={signUp} className="pill pill-sage pill-lg">Explore UAEGTM<ArrowRight size={17} aria-hidden /></a>
            <a href="/uae-b2b-database" className="pill pill-lg border border-cream/30 text-cream hover:bg-cream/10">Explore the Database</a>
          </div>
        </div>
      </section>
    </div>
  );
}
