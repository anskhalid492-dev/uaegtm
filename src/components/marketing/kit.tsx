// Shared website building blocks (C-97/C-100/C-102): layout widths, headline highlight, labels, links,
// breadcrumbs, FAQs and structured data. Used by the homepage and every landing page, so they look like one site.
import { ArrowRight, ChevronRight, Plus } from "lucide-react";
import type { ReactNode } from "react";
import { cx } from "@/components/ui";

export const WRAP = "mx-auto w-full max-w-[1200px] px-5 md:px-8";
export const H2 = "display text-[36px] text-black md:text-[52px]";

const shape = (fill: string) =>
  `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 40" preserveAspectRatio="none"><path fill="${fill}" d="M2.5 4.5C18 1.5 35 3 52 1.8S83 .6 97.6 2.4C99.4 14 98.4 26 99 37.6 82 39.4 66 37.8 49 38.8S15 39.6 1.2 38.2C.4 27 1.6 15 2.5 4.5Z"/></svg>`)}")`;
const SHAPES = {
  forest: { bg: shape("#244B3B"), text: "text-cream" },
  sage: { bg: shape("#DCE5D5"), text: "text-black" },
  cream: { bg: shape("#F5EFE3"), text: "text-black" },
} as const;

/**
 * Painted highlight (C-102): a hand-cut box with slightly wavy edges behind a complete word or phrase in a
 * headline. Olive Forest by default; Sage or Cream for variety (Cream on dark sections). Each wrapped line
 * gets its own box. Headlines only, never body text.
 */
export function Mark({ children, tone = "forest" }: { children: ReactNode; tone?: keyof typeof SHAPES }) {
  const s = SHAPES[tone];
  return (
    <span
      className={cx("mx-[0.04em] px-[0.16em] pb-[0.04em]", s.text)}
      style={{ backgroundImage: s.bg, backgroundSize: "100% 100%", backgroundRepeat: "no-repeat", boxDecorationBreak: "clone", WebkitBoxDecorationBreak: "clone" }}
    >
      {children}
    </span>
  );
}

export function Eyebrow({ children, dark, className }: { children: ReactNode; dark?: boolean; className?: string }) {
  return (
    <p className={cx("inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em]", dark ? "text-cream" : "text-cream-muted", className)}>
      <span aria-hidden className={cx("size-2 rounded-full", dark ? "bg-sage" : "bg-olive")} />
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

export function FaqList({ items }: { items: Faq[] }) {
  return (
    <div className="divide-y divide-black/10 border-y border-black/10">
      {items.map((f) => (
        <details key={f.q} className="group py-5">
          <summary className="flex cursor-pointer list-none items-start justify-between gap-6 text-lg font-semibold text-black [&::-webkit-details-marker]:hidden">
            {f.q}
            <Plus size={20} aria-hidden className="mt-1 shrink-0 text-olive transition-transform group-open:rotate-45" />
          </summary>
          <p className="mt-3 max-w-[46rem] text-[16px] leading-7 text-cream-muted">{f.a}</p>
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
