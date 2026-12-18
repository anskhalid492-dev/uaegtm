"use client";

// Filters held in the URL, shared by every search screen. Controls update at once (local state), then
// the URL follows; a URL change from outside (back button, a link, "Clear filters") replaces them.
// Keywords follow the URL 350 ms after the last keystroke.

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { NOT_FILTERS, withParam } from "@/lib/search/url-state";

export function useUrlFilters() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const fromUrl = params.toString();
  const [search, setSearch] = useState(fromUrl);
  const [seenUrl, setSeenUrl] = useState(fromUrl);
  if (fromUrl !== seenUrl) {
    setSeenUrl(fromUrl);
    setSearch(fromUrl);
  }
  const current = useMemo(() => new URLSearchParams(search), [search]);

  const go = useCallback(
    (next: string) => {
      setSearch(next);
      router.replace(next ? `${pathname}?${next}` : pathname, { scroll: false });
    },
    [router, pathname],
  );
  const set = (key: string, value: string) => go(withParam(search, key, value));

  const q = current.get("q") ?? "";
  const [text, setText] = useState(q);
  const [urlQ, setUrlQ] = useState(q);
  if (q !== urlQ) {
    setUrlQ(q);
    setText(q);
  }
  useEffect(() => {
    if (text.trim() === q) return;
    const t = setTimeout(() => go(withParam(search, "q", text.trim())), 350);
    return () => clearTimeout(t);
  }, [text, q, search, go]);

  /** Clear every filter but keep the keywords, the sort order and the page size. */
  const clearFilters = () => {
    const keep = new URLSearchParams();
    for (const k of NOT_FILTERS) {
      const v = current.get(k);
      if (v) keep.set(k, v);
    }
    go(keep.toString());
  };
  return { search, current, go, set, q, text, setText, clearFilters };
}
