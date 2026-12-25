"use client";
// Help Center search box: suggestions while typing (published titles from the server), Enter for the full
// results page, a clear button. Works without JavaScript as a plain GET form.
import { Search, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";

type Suggestion = { slug: string; title: string; category: string };

export function HelpSearch({ placeholder, initial = "", size = "lg" }: { placeholder: string; initial?: string; size?: "lg" | "md" }) {
  const [q, setQ] = useState(initial);
  const [items, setItems] = useState<Suggestion[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const list = useId();
  const input = useRef<HTMLInputElement>(null);
  const router = useRouter();

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) return;
    const ctl = new AbortController();
    const t = setTimeout(() => {
      fetch(`/api/help?suggest=${encodeURIComponent(term)}`, { signal: ctl.signal })
        .then((r) => (r.ok ? (r.json() as Promise<{ suggestions?: Suggestion[] }>) : { suggestions: [] }))
        .then((d: { suggestions?: Suggestion[] }) => { setItems(d.suggestions ?? []); setActive(-1); })
        .catch(() => {});
    }, 180);
    return () => { clearTimeout(t); ctl.abort(); };
  }, [q]);

  const shown = q.trim().length >= 2 ? items : [];
  const show = open && shown.length > 0;
  const big = size === "lg";
  return (
    <form action="/help/search" method="get" role="search" className="relative w-full" onSubmit={(e) => { if (!q.trim()) e.preventDefault(); else if (show && active >= 0 && shown[active]) { e.preventDefault(); router.push(`/help/articles/${shown[active].slug}`); } }}>
      <label htmlFor={`${list}-q`} className="sr-only">Search the Help Center</label>
      <div className={`flex items-center gap-3 rounded-full border border-black/15 bg-white pl-5 pr-2 shadow-[0_14px_40px_-24px_rgb(36_75_59/0.6)] focus-within:border-olive focus-within:ring-2 focus-within:ring-olive/25 ${big ? "h-16" : "h-12"}`}>
        <Search size={big ? 22 : 18} aria-hidden className="shrink-0 text-olive" />
        <input
          ref={input}
          id={`${list}-q`}
          name="q"
          type="search"
          value={q}
          autoComplete="off"
          maxLength={120}
          placeholder={placeholder}
          role="combobox"
          aria-expanded={show}
          aria-controls={list}
          aria-autocomplete="list"
          aria-activedescendant={show && active >= 0 ? `${list}-${active}` : undefined}
          onChange={(e) => { setQ(e.target.value); setOpen(true); }}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 120)}
          onKeyDown={(e) => {
            if (!show) return;
            if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => (a + 1) % shown.length); }
            else if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => (a <= 0 ? shown.length - 1 : a - 1)); }
            else if (e.key === "Escape") setOpen(false);
          }}
          className={`min-w-0 flex-1 bg-transparent text-black outline-none placeholder:text-cream-muted [&::-webkit-search-cancel-button]:hidden ${big ? "text-[17px]" : "text-[15px]"}`}
        />
        {q && (
          <button type="button" onClick={() => { setQ(""); input.current?.focus(); }} className="flex size-9 shrink-0 items-center justify-center rounded-full text-cream-muted hover:bg-sage-faint hover:text-black" aria-label="Clear search">
            <X size={18} aria-hidden />
          </button>
        )}
        <button type="submit" className={`pill pill-olive shrink-0 ${big ? "" : "!h-9 !px-4 text-sm"}`}>Search</button>
      </div>
      {show && (
        <ul id={list} role="listbox" aria-label="Suggested articles" className="absolute inset-x-0 top-full z-20 mt-2 overflow-hidden rounded-3xl border border-black/10 bg-white py-2 text-left shadow-[0_24px_48px_-24px_rgb(48_52_45/0.5)]">
          {shown.map((s, i) => (
            <li key={s.slug} id={`${list}-${i}`} role="option" aria-selected={i === active}>
              <a href={`/help/articles/${s.slug}`} className={`flex flex-col px-5 py-2.5 ${i === active ? "bg-sage-faint" : "hover:bg-sage-faint"}`}>
                <span className="text-[15px] font-medium text-black">{s.title}</span>
                <span className="text-[13px] text-cream-muted">{s.category}</span>
              </a>
            </li>
          ))}
        </ul>
      )}
    </form>
  );
}
