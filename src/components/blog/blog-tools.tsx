"use client";
// Interactive parts of a blog article (C-141): the table of contents that follows your place, share links,
// the view count and video embeds that load only when the reader presses play (no third-party requests before).
import { Check, ChevronDown, Link2, Play } from "lucide-react";
import { useEffect, useState } from "react";

export type TocItem = { id: string; text: string; level: 2 | 3 };

/** Highlights the section being read; on phones it folds into a button above the article. */
export function Toc({ items }: { items: TocItem[] }) {
  const [active, setActive] = useState(items[0]?.id ?? "");
  useEffect(() => {
    const els = items.map((h) => document.getElementById(h.id)).filter((x): x is HTMLElement => !!x);
    if (!els.length || typeof IntersectionObserver === "undefined") return;
    const seen = new Map<string, boolean>();
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) seen.set(e.target.id, e.isIntersecting);
        const top = els.find((el) => seen.get(el.id));
        if (top) setActive(top.id);
      },
      { rootMargin: "-96px 0px -60% 0px" },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [items]);
  const list = (onPick?: () => void) => (
    <ol className="space-y-1 text-[14.5px] leading-5">
      {items.map((h) => (
        <li key={h.id} className={h.level === 3 ? "pl-4" : ""}>
          <a
            href={`#${h.id}`}
            onClick={onPick}
            aria-current={active === h.id ? "location" : undefined}
            className={`block border-l-2 py-1.5 pl-3 transition-colors ${active === h.id ? "border-olive font-medium text-black" : "border-black/10 text-cream-muted hover:border-black/30 hover:text-black"}`}
          >
            {h.text}
          </a>
        </li>
      ))}
    </ol>
  );
  const [open, setOpen] = useState(false);
  return (
    <>
      <nav aria-label="In this article" className="hidden lg:block">
        <p className="mb-3 text-[13px] font-semibold text-black">In this article</p>
        {list()}
      </nav>
      <nav aria-label="In this article, on phones" className="border-y border-black/10 lg:hidden">
        <button type="button" aria-expanded={open} onClick={() => setOpen((v) => !v)} className="flex w-full items-center justify-between py-4 text-left text-[15px] font-semibold text-black">
          In this article
          <ChevronDown size={18} aria-hidden className={`transition-transform ${open ? "rotate-180" : ""}`} />
        </button>
        {open && <div className="pb-4">{list(() => setOpen(false))}</div>}
      </nav>
    </>
  );
}

/** Share links that open the network's own share page (nothing loads from them until clicked), plus copy link. */
export function Share({ url, title }: { url: string; title: string }) {
  const [done, setDone] = useState(false);
  const u = encodeURIComponent(url);
  const t = encodeURIComponent(title);
  const links = [
    { name: "LinkedIn", label: "Share on LinkedIn", href: `https://www.linkedin.com/sharing/share-offsite/?url=${u}` },
    { name: "WhatsApp", label: "Share on WhatsApp", href: `https://wa.me/?text=${t}%20${u}` },
    { name: "Email", label: "Share by email", href: `mailto:?subject=${t}&body=${u}` },
  ];
  return (
    <div className="flex flex-wrap items-center gap-2">
      {links.map((l) => (
        <a key={l.name} href={l.href} aria-label={l.label} {...(l.href.startsWith("https") ? { target: "_blank", rel: "noopener noreferrer" } : {})} className="inline-flex h-10 items-center rounded-full border border-black/15 px-4 text-[14px] font-medium text-black hover:border-olive hover:bg-sage-faint">
          {l.name}
        </a>
      ))}
      <button
        type="button"
        onClick={() => navigator.clipboard?.writeText(url).then(() => { setDone(true); setTimeout(() => setDone(false), 2000); }).catch(() => {})}
        className="inline-flex h-10 items-center gap-2 rounded-full border border-black/15 px-4 text-[14px] font-medium text-black hover:border-olive hover:bg-sage-faint"
      >
        {done ? <Check size={16} aria-hidden /> : <Link2 size={16} aria-hidden />}
        <span aria-live="polite">{done ? "Link copied" : "Copy link"}</span>
      </button>
    </div>
  );
}

/** Counts one view per article per browser session. Nothing personal is sent or stored. */
export function ViewBeacon({ slug }: { slug: string }) {
  useEffect(() => {
    const key = `blog-view:${slug}`;
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, "1");
    } catch {
      /* storage unavailable: still count once for this page load */
    }
    fetch("/api/blog", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "view", slug }) }).catch(() => {});
  }, [slug]);
  return null;
}

/** A YouTube (no-cookie) or Vimeo video that loads only after the reader presses play. */
export function VideoEmbed({ provider, id, caption }: { provider: "youtube" | "vimeo"; id: string; caption: string }) {
  const [on, setOn] = useState(false);
  const src = provider === "youtube" ? `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0` : `https://player.vimeo.com/video/${id}?autoplay=1&dnt=1`;
  const name = provider === "youtube" ? "YouTube" : "Vimeo";
  return (
    <figure className="mt-10">
      <div className="relative aspect-video overflow-hidden rounded-[14px] bg-olive">
        {on ? (
          <iframe src={src} title={caption || `${name} video`} className="absolute inset-0 size-full" allow="autoplay; fullscreen; picture-in-picture; encrypted-media" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" />
        ) : (
          <button type="button" onClick={() => setOn(true)} className="group absolute inset-0 flex flex-col items-center justify-center gap-3 text-cream">
            <span className="flex size-16 items-center justify-center rounded-full bg-cream text-olive transition-transform group-hover:scale-105"><Play size={26} aria-hidden className="ml-1" /></span>
            <span className="text-[15px] font-medium">Play video{caption ? `: ${caption}` : ""}</span>
            <span className="text-[13px] text-cream/70">Loads from {name}</span>
          </button>
        )}
      </div>
      {caption && <figcaption className="mt-3 text-[14px] leading-6 text-cream-muted">{caption}</figcaption>}
    </figure>
  );
}
