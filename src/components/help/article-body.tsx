// Renders a Help article's blocks as React elements (public page and the admin preview share it, so the
// preview matches). Article text never becomes HTML: there is no dangerouslySetInnerHTML anywhere here.
import { AlertTriangle, Info, Lightbulb } from "lucide-react";
import type { ReactNode } from "react";
import type { Block, Inline } from "@/lib/help/markdown";

export function Inlines({ c }: { c: Inline[] }): ReactNode {
  return c.map((x, i) => {
    if (x.t === "text") return x.v;
    if (x.t === "code") return <code key={i} className="rounded-md bg-sage/60 px-1.5 py-0.5 font-mono text-[0.88em] text-black">{x.v}</code>;
    if (x.t === "b") return <strong key={i} className="font-semibold text-black"><Inlines c={x.c} /></strong>;
    if (x.t === "i") return <em key={i}><Inlines c={x.c} /></em>;
    const external = /^https:/.test(x.href) && !/^https:\/\/(www\.)?uaegtm\.com/.test(x.href);
    return (
      <a key={i} href={x.href} className="font-medium text-olive underline decoration-olive/40 underline-offset-4 hover:decoration-olive" {...(external ? { rel: "noopener noreferrer", target: "_blank" } : {})}>
        <Inlines c={x.c} />
        {external && <span className="sr-only"> (opens in a new tab)</span>}
      </a>
    );
  });
}

const CALLOUT = {
  note: { label: "Note", icon: Info, box: "border-olive/25 bg-sage-light" },
  tip: { label: "Tip", icon: Lightbulb, box: "border-olive/25 bg-cream" },
  warning: { label: "Important", icon: AlertTriangle, box: "border-warn/30 bg-warn-tint" },
} as const;

/** `imageBase` lets the admin preview load images through the admin route (the public one may be closed). */
export function ArticleBody({ blocks, imageBase }: { blocks: Block[]; imageBase?: string }) {
  return (
    <div className="help-body text-[17px] leading-8 text-black/90">
      {blocks.map((b, i) => {
        switch (b.t) {
          case "h2":
            return <h2 key={i} id={b.id} className="mt-12 scroll-mt-24 text-[26px] font-semibold leading-tight tracking-tight text-black first:mt-0"><Inlines c={b.c} /></h2>;
          case "h3":
            return <h3 key={i} id={b.id} className="mt-8 scroll-mt-24 text-[20px] font-semibold text-black"><Inlines c={b.c} /></h3>;
          case "p":
            return <p key={i} className="mt-5"><Inlines c={b.c} /></p>;
          case "ul":
            return <ul key={i} className="mt-5 space-y-2 pl-1">{b.items.map((it, k) => <li key={k} className="relative pl-6 before:absolute before:left-1 before:top-[0.8em] before:size-1.5 before:rounded-full before:bg-olive"><Inlines c={it} /></li>)}</ul>;
          case "ol":
            return <ol key={i} className="mt-5 list-decimal space-y-2 pl-6 marker:font-semibold marker:text-olive">{b.items.map((it, k) => <li key={k} className="pl-1"><Inlines c={it} /></li>)}</ol>;
          case "table":
            return (
              <div key={i} className="relative mt-6 overflow-x-auto rounded-2xl border border-black/10" tabIndex={0} role="region" aria-label="Table">
                <table className="w-full min-w-[28rem] border-collapse text-left text-[15px] leading-6">
                  <thead className="bg-sage-light"><tr>{b.head.map((h, k) => <th key={k} scope="col" className="px-4 py-3 font-semibold text-black"><Inlines c={h} /></th>)}</tr></thead>
                  <tbody>{b.rows.map((r, k) => <tr key={k} className="border-t border-black/10">{r.map((c, j) => <td key={j} className="px-4 py-3 align-top"><Inlines c={c} /></td>)}</tr>)}</tbody>
                </table>
              </div>
            );
          case "img":
            return (
              <figure key={i} className="mt-8">
                {/* Article images are uploaded, sniffed raster files served from our own address. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={imageBase ? b.src.replace(/^\/help\/media\//, `${imageBase}/`) : b.src} alt={b.alt} loading="lazy" decoding="async" className="w-full rounded-2xl border border-black/10 bg-white" />
                {b.caption && <figcaption className="mt-3 text-sm leading-6 text-cream-muted">{b.caption}</figcaption>}
              </figure>
            );
          case "callout": {
            if (b.kind === "tip")
              return (
                // Tips get their own treatment (founder, 2026-12-25): an Olive Forest card, a lit bulb and a big faint one behind.
                <aside key={i} aria-label="Tip" className="relative mt-8 overflow-hidden rounded-[26px] bg-olive px-6 pb-6 pt-5 text-cream shadow-[0_22px_44px_-26px_rgb(36_75_59/0.9)]">
                  <Lightbulb aria-hidden strokeWidth={1.2} className="pointer-events-none absolute -bottom-6 -right-4 size-36 rotate-12 text-cream/10" />
                  <div className="relative flex items-center gap-3">
                    <span aria-hidden className="flex size-10 items-center justify-center rounded-2xl bg-sage text-olive shadow-[0_0_0_6px_rgb(220_229_213/0.15)]"><Lightbulb size={19} /></span>
                    <span className="rounded-full bg-cream/15 px-3 py-1 text-[12.5px] font-semibold tracking-wide text-cream">Pro tip</span>
                  </div>
                  <div className="relative mt-4 space-y-2 text-[16.5px] leading-7 text-cream/95 [&_a]:text-cream [&_a]:decoration-cream/50 [&_code]:bg-cream/15 [&_code]:text-cream [&_strong]:text-cream">{b.c.map((p, j) => <p key={j}><Inlines c={p} /></p>)}</div>
                </aside>
              );
            const k = CALLOUT[b.kind];
            return (
              <aside key={i} className={`mt-6 flex gap-3 rounded-2xl border px-5 py-4 text-[15.5px] leading-7 ${k.box}`} aria-label={k.label}>
                <k.icon size={18} aria-hidden className="mt-1 shrink-0 text-black" />
                <div><p className="font-semibold text-black">{k.label}</p>{b.c.map((p, j) => <p key={j} className={j ? "mt-2" : "mt-0.5"}><Inlines c={p} /></p>)}</div>
              </aside>
            );
          }
          case "steps":
            return (
              <ol key={i} className="mt-6 space-y-0 rounded-2xl border border-black/10 bg-white" aria-label="Steps">
                {b.items.map((s, k) => (
                  <li key={k} className="flex gap-4 border-t border-black/10 px-5 py-4 first:border-t-0">
                    <span aria-hidden className="flex size-7 shrink-0 items-center justify-center rounded-full bg-olive text-[13px] font-semibold text-cream">{k + 1}</span>
                    <div className="text-[15.5px] leading-7">
                      <p className="font-semibold text-black"><span className="sr-only">Step {k + 1}: </span><Inlines c={s.title} /></p>
                      {s.detail.length > 0 && <p className="text-black/90"><Inlines c={s.detail} /></p>}
                    </div>
                  </li>
                ))}
              </ol>
            );
          case "code":
            return <pre key={i} className="relative mt-6 overflow-x-auto rounded-2xl bg-black px-5 py-4 font-mono text-[14px] leading-6 text-cream" tabIndex={0} role="region" aria-label="Code"><code>{b.v}</code></pre>;
        }
      })}
    </div>
  );
}
