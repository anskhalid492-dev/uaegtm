// Renders a blog article's blocks as React elements (public page and admin preview share it, so the preview
// matches). Article text never becomes HTML: no dangerouslySetInnerHTML here. Images carry their stored width
// and height so the page doesn't jump while they load.
import { AlertTriangle, ArrowRight, Info, Lightbulb } from "lucide-react";
import { Fragment } from "react";
import { Inlines } from "@/components/help/article-body";
import { ctaFor } from "@/lib/blog/ctas";
import { mediaSrc } from "@/lib/blog/format";
import type { Media } from "@/lib/blog/service";
import type { Block } from "@/lib/help/markdown";
import { VideoEmbed } from "./blog-tools";

type Img = { src: string; alt: string; caption: string };
export type MediaLookup = { media: Map<string, Media>; base?: string };

function Picture({ img, m, sizes, className }: { img: Img; m: MediaLookup; sizes?: string; className?: string }) {
  const id = img.src.match(/^\/blog\/media\/([A-Za-z0-9-]+)$/)?.[1];
  const rec = id ? m.media.get(id) : undefined;
  if (!rec) return null; // an image that was deleted or never uploaded: show nothing rather than a broken image
  const caption = img.caption || rec.caption;
  return (
    <figure className={className}>
      {/* Uploaded, sniffed raster files served from our own address, with their real dimensions. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={mediaSrc(rec, m.base)} alt={img.alt || rec.alt} width={rec.width} height={rec.height} sizes={sizes} loading="lazy" decoding="async" className="h-auto w-full rounded-[14px] bg-sage-faint" />
      {caption && <figcaption className="mt-3 text-[14px] leading-6 text-cream-muted">{caption}</figcaption>}
    </figure>
  );
}

const CALLOUT = {
  note: { label: "Note", icon: Info, box: "border-olive bg-sage-faint" },
  tip: { label: "Tip", icon: Lightbulb, box: "border-olive bg-cream" },
  warning: { label: "Important", icon: AlertTriangle, box: "border-warn bg-warn-tint" },
} as const;

export function BlogBody({ blocks, m }: { blocks: Block[]; m: MediaLookup }) {
  return (
    <div className="blog-body text-[18px] leading-[1.8] text-black/90">
      {blocks.map((b, i) => {
        switch (b.t) {
          case "h2":
            return <h2 key={i} id={b.id} className="mt-14 scroll-mt-28 text-[28px] font-semibold leading-[1.2] tracking-[-0.015em] text-black first:mt-0 md:text-[31px]"><Inlines c={b.c} /></h2>;
          case "h3":
            return <h3 key={i} id={b.id} className="mt-10 scroll-mt-28 text-[22px] font-semibold leading-snug text-black"><Inlines c={b.c} /></h3>;
          case "h4":
            return <h4 key={i} id={b.id} className="mt-8 scroll-mt-28 text-[18px] font-semibold text-black"><Inlines c={b.c} /></h4>;
          case "p":
            return <p key={i} className="mt-6"><Inlines c={b.c} /></p>;
          case "ul":
            return <ul key={i} className="mt-6 space-y-2.5">{b.items.map((it, k) => <li key={k} className="relative pl-7 before:absolute before:left-1.5 before:top-[0.78em] before:h-[2px] before:w-3 before:bg-olive"><Inlines c={it} /></li>)}</ul>;
          case "ol":
            return <ol key={i} className="mt-6 list-decimal space-y-2.5 pl-7 marker:font-semibold marker:text-olive">{b.items.map((it, k) => <li key={k} className="pl-1.5"><Inlines c={it} /></li>)}</ol>;
          case "table":
            return (
              <div key={i} className="relative mt-8 overflow-x-auto border-y-2 border-black" tabIndex={0} role="region" aria-label="Table">
                <table className="w-full min-w-[30rem] border-collapse text-left text-[15.5px] leading-6">
                  <thead><tr>{b.head.map((h, k) => <th key={k} scope="col" className="border-b border-black/20 px-3 py-3 font-semibold text-black first:pl-0"><Inlines c={h} /></th>)}</tr></thead>
                  <tbody>{b.rows.map((r, k) => <tr key={k} className="border-t border-black/10 first:border-t-0">{r.map((c, j) => <td key={j} className={`px-3 py-3 align-top first:pl-0 ${j === 0 ? "font-medium text-black" : ""}`}><Inlines c={c} /></td>)}</tr>)}</tbody>
                </table>
              </div>
            );
          case "img":
            return <Picture key={i} img={b} m={m} sizes="(min-width: 768px) 680px, 100vw" className="mt-10" />;
          case "gallery":
            return (
              <div key={i} className={`mt-10 grid gap-4 ${b.images.length === 1 ? "" : "sm:grid-cols-2"}`} role="group" aria-label="Image gallery">
                {b.images.map((img, k) => <Picture key={k} img={img} m={m} sizes="(min-width: 768px) 340px, 100vw" />)}
              </div>
            );
          case "callout": {
            const k = CALLOUT[b.kind];
            return (
              <aside key={i} className={`mt-8 border-l-[3px] px-6 py-5 text-[16.5px] leading-7 ${k.box}`} aria-label={k.label}>
                <p className="flex items-center gap-2 font-semibold text-black"><k.icon size={17} aria-hidden />{k.label}</p>
                {b.c.map((p, j) => <p key={j} className="mt-2"><Inlines c={p} /></p>)}
              </aside>
            );
          }
          case "quote":
            return (
              <figure key={i} className="my-12">
                <blockquote className="border-t-2 border-olive pt-6 text-[24px] font-medium leading-[1.4] tracking-[-0.01em] text-olive md:text-[28px]">
                  {b.c.map((p, j) => <p key={j} className={j ? "mt-4" : ""}><Inlines c={p} /></p>)}
                </blockquote>
                {b.cite && <figcaption className="mt-4 text-[15px] text-cream-muted">{b.cite}</figcaption>}
              </figure>
            );
          case "hr":
            return <hr key={i} className="mx-auto my-12 w-24 border-0 border-t-2 border-olive/40" />;
          case "steps":
            return (
              <ol key={i} className="mt-8 border-t border-black/10" aria-label="Steps">
                {b.items.map((s, k) => (
                  <li key={k} className="grid grid-cols-[2.5rem_1fr] gap-x-3 border-b border-black/10 py-5">
                    <span aria-hidden className="text-[22px] font-semibold leading-7 text-olive">{k + 1}</span>
                    <div className="text-[16.5px] leading-7">
                      <p className="font-semibold text-black"><span className="sr-only">Step {k + 1}: </span><Inlines c={s.title} /></p>
                      {s.detail.length > 0 && <p><Inlines c={s.detail} /></p>}
                    </div>
                  </li>
                ))}
              </ol>
            );
          case "code":
            return <pre key={i} className="relative mt-8 overflow-x-auto rounded-[14px] bg-black px-5 py-4 font-mono text-[14px] leading-6 text-cream" tabIndex={0} role="region" aria-label="Code"><code>{b.v}</code></pre>;
          case "video":
            return <VideoEmbed key={i} provider={b.provider} id={b.id} caption={b.caption} />;
          case "cta": {
            const c = ctaFor(b.key);
            if (!c) return <Fragment key={i} />;
            return (
              <aside key={i} aria-label="From UAEGTM" className="my-12 grid gap-5 rounded-[18px] bg-olive px-7 py-7 text-cream md:grid-cols-[1fr_auto] md:items-center md:px-8">
                <div>
                  <p className="text-[21px] font-semibold leading-snug">{c.title}</p>
                  <p className="mt-2 text-[15.5px] leading-7 text-cream/80">{c.line}</p>
                </div>
                <a href={c.href} className="pill pill-sage justify-self-start whitespace-nowrap">{c.label}<ArrowRight size={16} aria-hidden /></a>
              </aside>
            );
          }
        }
      })}
    </div>
  );
}
