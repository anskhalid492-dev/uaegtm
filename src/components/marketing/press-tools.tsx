"use client";
// Small interactive parts of /press (C-144): copy buttons and the section bar that marks where you are.
import { Check, Copy } from "lucide-react";
import { useEffect, useState } from "react";
import { cx } from "@/components/ui";

export function CopyButton({ text, label, dark }: { text: string; label: string; dark?: boolean }) {
  const [done, setDone] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setDone(true);
      setTimeout(() => setDone(false), 2000);
    } catch {
      setDone(false);
    }
  };
  return (
    <button
      type="button"
      onClick={copy}
      className={cx("inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-[13px] font-semibold transition-colors", dark ? "border-cream/30 text-cream hover:bg-cream/10" : "border-black/15 bg-white text-black hover:border-olive hover:text-olive")}
      aria-label={done ? `Copied ${label}` : `Copy ${label}`}
    >
      {done ? <Check size={14} aria-hidden /> : <Copy size={14} aria-hidden />}
      <span aria-hidden>{done ? "Copied" : "Copy"}</span>
      <span role="status" className="sr-only">{done ? "Copied to clipboard" : ""}</span>
    </button>
  );
}

export function SectionBar({ sections }: { sections: { id: string; label: string }[] }) {
  const [active, setActive] = useState(sections[0]?.id ?? "");
  useEffect(() => {
    const seen = new Map<string, boolean>();
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) seen.set(e.target.id, e.isIntersecting);
        const first = sections.find((s) => seen.get(s.id));
        if (first) setActive(first.id);
      },
      { rootMargin: "-140px 0px -55% 0px" },
    );
    for (const s of sections) {
      const el = document.getElementById(s.id);
      if (el) io.observe(el);
    }
    return () => io.disconnect();
  }, [sections]);
  return (
    <nav aria-label="Press kit sections" className="sticky top-[72px] z-30 border-y border-black/10 bg-cream/95 backdrop-blur-sm">
      <ul className="mx-auto flex w-full max-w-[1200px] gap-1 overflow-x-auto px-5 py-2.5 md:px-8 [scrollbar-width:none]">
        {sections.map((s) => (
          <li key={s.id} className="shrink-0">
            <a
              href={`#${s.id}`}
              aria-current={active === s.id ? "location" : undefined}
              className={cx("block rounded-full px-3.5 py-1.5 text-[13px] font-semibold transition-colors", active === s.id ? "bg-olive text-cream" : "text-black/75 hover:bg-white hover:text-black")}
            >
              {s.label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
