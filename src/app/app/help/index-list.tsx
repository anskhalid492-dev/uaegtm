"use client";

import { Search } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Icon, Input } from "@/components/ui";

type A = { slug: string; title: string; summary: string; group: string };

export function HelpIndex({ articles }: { articles: A[] }) {
  const [q, setQ] = useState("");
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const shown = articles.filter((a) => words.every((w) => `${a.title} ${a.summary} ${a.group}`.toLowerCase().includes(w)));
  const groups = [...new Set(shown.map((a) => a.group))];
  return (
    <div className="space-y-6">
      <label className="relative block max-w-md">
        <span className="sr-only">Search the documentation</span>
        <Icon icon={Search} className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-muted" />
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search, e.g. credits, export, Habibi" className="ps-9" />
      </label>
      {shown.length === 0 && <p className="text-sm text-muted">No articles match &ldquo;{q}&rdquo;.</p>}
      {groups.map((g) => (
        <section key={g} aria-labelledby={`g-${g}`}>
          <h2 id={`g-${g}`} className="mb-2 text-sm font-semibold text-muted">
            {g}
          </h2>
          <ul className="grid gap-3 sm:grid-cols-2">
            {shown
              .filter((a) => a.group === g)
              .map((a) => (
                <li key={a.slug}>
                  <Link href={`/app/help/${a.slug}`} className="block h-full rounded-xl border border-line bg-white p-4 hover:border-brand-green">
                    <span className="block font-semibold">{a.title}</span>
                    <span className="mt-1 block text-sm text-muted">{a.summary}</span>
                  </Link>
                </li>
              ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
