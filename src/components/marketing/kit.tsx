// Shared website building blocks (C-97/C-100/C-102): layout widths, headline highlight, labels, links,
// breadcrumbs, FAQs and structured data. Used by the homepage and every landing page, so they look like one site.
import { ArrowRight, Check, ChevronRight, Lock, Minus, Search } from "lucide-react";
import type { ReactNode } from "react";
import { cx } from "@/components/ui";

export const WRAP = "mx-auto w-full max-w-[1200px] px-5 md:px-8";
export const H2 = "display text-[36px] text-black md:text-[52px]";

const shape = (fill: string) =>
  `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 40" preserveAspectRatio="none"><path fill="${fill}" d="M2.5 4.5C18 1.5 35 3 52 1.8S83 .6 97.6 2.4C99.4 14 98.4 26 99 37.6 82 39.4 66 37.8 49 38.8S15 39.6 1.2 38.2C.4 27 1.6 15 2.5 4.5Z"/></svg>`)}")`;
/** On dark sections the same Olive Forest box gets a thin cream edge so its shape still reads. */
const shapeDark = `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 40" preserveAspectRatio="none"><path fill="#244B3B" stroke="#F5EFE3" stroke-opacity="0.55" stroke-width="1.2" vector-effect="non-scaling-stroke" d="M2.5 4.5C18 1.5 35 3 52 1.8S83 .6 97.6 2.4C99.4 14 98.4 26 99 37.6 82 39.4 66 37.8 49 38.8S15 39.6 1.2 38.2C.4 27 1.6 15 2.5 4.5Z"/></svg>`)}")`;

/**
 * Painted highlight (C-102, C-107): a hand-cut Olive Forest box with cream text behind a complete word or phrase
 * in a headline. Always Olive Forest, never sage, cream or red (founder, 2026-12-23). On dark sections pass `dark`
 * for a thin cream edge. Each wrapped line gets its own box. Headlines only, never body text.
 */
export function Mark({ children, dark }: { children: ReactNode; dark?: boolean }) {
  return (
    <span
      className="mx-[0.04em] px-[0.16em] pb-[0.04em] text-cream"
      style={{ backgroundImage: dark ? shapeDark : shape("#244B3B"), backgroundSize: "100% 100%", backgroundRepeat: "no-repeat", boxDecorationBreak: "clone", WebkitBoxDecorationBreak: "clone" }}
    >
      {children}
    </span>
  );
}

/** Section label (C-111): a small rounded tag in sentence case, with an Olive Forest dot. */
export function Eyebrow({ children, dark, className }: { children: ReactNode; dark?: boolean; className?: string }) {
  return (
    <p className={cx("inline-flex items-center gap-2 rounded-full border py-1 pl-2 pr-3 text-[13px] font-semibold", dark ? "border-white/20 bg-white/10 text-cream" : "border-black/10 bg-white text-black shadow-[0_1px_2px_rgb(48_52_45/0.08)]", className)}>
      <span aria-hidden className={cx("flex size-4 items-center justify-center rounded-full", dark ? "bg-cream/20" : "bg-sage-light")}><span className={cx("size-1.5 rounded-full", dark ? "bg-cream" : "bg-olive")} /></span>
      {children}
    </p>
  );
}

export function Underlink({ href, children, dark }: { href: string; children: ReactNode; dark?: boolean }) {
  return (
    <a href={href} className={cx("group inline-flex items-center gap-1.5 border-b-2 pb-0.5 text-sm font-semibold", dark ? "border-sage text-cream" : "border-olive text-black")}>
      {children}
      <ArrowRight size={15} aria-hidden className="transition-transform group-hover:translate-x-0.5" />
    </a>
  );
}

export type Crumb = { label: string; href?: string };

export function Breadcrumbs({ items }: { items: Crumb[] }) {
  return (
    <nav aria-label="Breadcrumb">
      <ol className="flex flex-wrap items-center gap-1.5 text-sm text-cream-muted">
        {items.map((c, i) => (
          <li key={c.label} className="flex items-center gap-1.5">
            {i > 0 && <ChevronRight size={14} aria-hidden className="opacity-60" />}
            {c.href ? <a href={c.href} className="hover:text-black hover:underline hover:underline-offset-4">{c.label}</a> : <span aria-current="page" className="font-medium text-black">{c.label}</span>}
          </li>
        ))}
      </ol>
    </nav>
  );
}

export type Faq = { q: string; a: string };

/** FAQ cards in the homepage's style (C-107): rounded white cards, round plus/minus button. */
export function FaqList({ items }: { items: Faq[] }) {
  return (
    <div className="space-y-3">
      {items.map((f) => (
        <details key={f.q} className="group rounded-3xl border border-black/10 bg-white px-6 shadow-[0_8px_24px_-20px_rgb(48_52_45/0.5)] open:border-olive/40">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-6 py-5 text-[15px] font-semibold text-black [&::-webkit-details-marker]:hidden">
            {f.q}
            <span aria-hidden className="relative flex size-8 shrink-0 items-center justify-center rounded-full bg-sage text-black group-open:bg-black">
              <i className="absolute h-[2px] w-3 rounded bg-black group-open:bg-cream" />
              <i className="absolute h-3 w-[2px] rounded bg-black transition-transform group-open:scale-y-0" />
            </span>
          </summary>
          <p className="max-w-[44rem] pb-6 text-sm leading-7 text-cream-muted">{f.a}</p>
        </details>
      ))}
    </div>
  );
}

/** Structured data for search engines. Content is our own static copy, never user input. */
export function JsonLd({ data }: { data: object }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />;
}

export const breadcrumbLd = (items: { name: string; url: string }[]) => ({
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: items.map((it, i) => ({ "@type": "ListItem", position: i + 1, name: it.name, item: it.url })),
});

export const faqLd = (items: Faq[]) => ({
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: items.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
});

/** Paints `mark` inside `text` (an exact phrase of it) with the highlight. */
export function Painted({ text, mark, dark }: { text: string; mark: string; dark?: boolean }) {
  const i = text.indexOf(mark);
  if (i < 0) return <>{text}</>;
  return <>{text.slice(0, i)}<Mark dark={dark}>{mark}</Mark>{text.slice(i + mark.length)}</>;
}

export function DemoTag({ className }: { className?: string }) {
  return <span className={cx("inline-flex items-center rounded-full border border-black/10 bg-white px-2.5 py-0.5 text-[11px] font-semibold text-cream-muted", className)}>Demonstration data</span>;
}

export type Cell = string | { mask: string } | { channels: [string, boolean][] };

export function SampleCell({ cell }: { cell: Cell }): ReactNode {
  if (typeof cell === "string") return cell === "Not on file" ? <span className="italic text-cream-muted">Not on file</span> : cell;
  if ("mask" in cell) return <span className="inline-flex items-center gap-1 rounded-full border border-black/10 px-2 py-0.5 text-xs font-medium text-cream-muted"><Lock size={11} aria-hidden />{cell.mask} on file</span>;
  return (
    <span className="flex flex-wrap gap-1.5">
      {cell.channels.map(([name, on]) => (
        <span key={name} className={cx("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium", on ? "bg-sage text-olive-dark" : "border border-black/10 text-cream-muted")}>
          {on ? <Check size={11} strokeWidth={3} aria-hidden /> : <Minus size={11} aria-hidden />}
          {name}<span className="sr-only">{on ? ": on file" : ": not on file"}</span>
        </span>
      ))}
    </span>
  );
}

/** Hero visual: the product's search window for a page's example search (fictional, labelled). */
export function SearchWindow({ tab, query, chips, rows }: { tab: string; query: string; chips: string[]; rows: [string, string][] }) {
  return (
    <div className="relative min-w-0">
      <div className="overflow-hidden rounded-2xl border border-black/10 bg-white shadow-[0_30px_60px_-30px_rgb(48_52_45/0.5)]">
        <div className="flex items-center justify-between gap-3 border-b border-black/10 bg-cream/60 px-4 py-3">
          <span className="rounded-full bg-olive px-3 py-1 text-xs font-semibold text-cream">{tab}</span>
          <DemoTag />
        </div>
        <div className="p-5">
          <p className="flex h-11 items-center gap-2.5 rounded-lg border border-black/15 px-3.5 text-[15px] text-black"><Search size={16} aria-hidden className="text-olive" />{query}</p>
          <ul className="mt-3 flex flex-wrap gap-1.5" aria-label="Filters in this example">
            {chips.map((ch) => <li key={ch} className="rounded-full bg-sage px-2.5 py-1 text-xs font-semibold text-olive-dark">{ch}</li>)}
          </ul>
          <ul className="mt-5 divide-y divide-black/[0.07] border-t border-black/[0.07]">
            {rows.map(([t, s]) => (
              <li key={t} className="flex items-center gap-3 py-3">
                <span aria-hidden className="flex size-9 shrink-0 items-center justify-center rounded-full bg-sage-faint text-sm font-bold text-olive">{t[0]}</span>
                <span className="min-w-0">
                  <span className="block truncate text-[15px] font-semibold text-black">{t}</span>
                  <span className="block truncate text-sm text-cream-muted">{s}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}


/**
 * The homepage's closing section (zig-zag edge into black). The one final call to action on the homepage, the
 * index pages and every industry page (founder, 2026-12-23: "use home page cta, don't create any other").
 */
export function HomeClosing({ signUp, mail }: { signUp: string; mail: string }) {
  return (
    <section aria-labelledby="final-title" className="relative bg-black text-cream">
      <svg aria-hidden viewBox="0 0 1200 80" preserveAspectRatio="none" className="absolute -top-[79px] left-0 h-20 w-full text-black">
        <path fill="currentColor" d="M0 80 L0 40 L60 10 L130 45 L210 5 L300 42 L380 14 L470 48 L560 0 L650 44 L740 12 L830 46 L920 8 L1010 42 L1100 16 L1200 50 L1200 80 Z" />
      </svg>
      <div className={cx(WRAP, "py-24 text-center md:py-28")}>
        <h2 id="final-title" className="display mx-auto max-w-[16ch] text-[42px] md:text-[68px]">
          See your market before you spend <Mark dark>a dirham.</Mark>
        </h2>
        <p className="mx-auto mt-6 max-w-[32rem] text-[17px] leading-8 text-cream/80">Search and preview results for free. Credits are used only when you reveal a contact or export records.</p>
        <div className="mt-10 flex flex-wrap justify-center gap-3">
          <a href={signUp} className="pill pill-sage pill-lg">Get started<ArrowRight size={17} aria-hidden /></a>
          <a href={mail} className="pill pill-lg border border-white/25 text-cream hover:bg-white/10">Contact sales</a>
        </div>
      </div>
    </section>
  );
}
