"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { SearchInput } from "@/components/ui";

export type IndexEntry = { section: string; sectionTitle: string; label: string; value: string };

/** Finds a setting by name or current value and links to its section. Searches only the values already on the page. */
export function SettingsSearch({ index }: { index: IndexEntry[] }) {
  const [q, setQ] = useState("");
  const hits = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (t.length < 2) return [];
    return index.filter((e) => `${e.label} ${e.value} ${e.sectionTitle}`.toLowerCase().includes(t)).slice(0, 8);
  }, [q, index]);
  return (
    <div className="relative">
      <SearchInput value={q} onChange={setQ} placeholder="Search settings, e.g. backup, sign-in, Stripe" label="Search settings" />
      {q.trim().length >= 2 && (
        <div className="mt-2 overflow-hidden rounded-lg border border-line bg-white">
          {hits.length === 0 ? (
            <p className="px-4 py-3 text-sm text-muted">No setting matches “{q.trim()}”.</p>
          ) : (
            <ul className="divide-y divide-line">
              {hits.map((h) => (
                <li key={`${h.section}-${h.label}`}>
                  <Link href={`/admin/settings/${h.section}`} className="flex items-baseline justify-between gap-4 px-4 py-2.5 text-sm hover:bg-surface/60">
                    <span>
                      <span className="font-medium">{h.label}</span>
                      <span className="ml-2 text-xs text-muted">{h.sectionTitle}</span>
                    </span>
                    <span className="truncate text-xs text-muted">{h.value}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
