"use client";

import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { Button, SearchInput } from "@/components/ui";

const TARGETS = [
  { id: "people", label: "People", href: "/app/people", placeholder: "Name or job title" },
  { id: "companies", label: "Companies", href: "/app/companies", placeholder: "Company name or website" },
  { id: "local", label: "Local businesses", href: "/app/search", placeholder: "Business name or keyword" },
] as const;

/** Starts a search from the dashboard: opens the chosen search page with the words in its URL (`q`). */
export function QuickSearch() {
  const router = useRouter();
  const [target, setTarget] = useState<(typeof TARGETS)[number]["id"]>("people");
  const [text, setText] = useState("");
  const name = useId();
  const t = TARGETS.find((x) => x.id === target)!;
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        const q = text.trim();
        router.push(q ? `${t.href}?q=${encodeURIComponent(q)}` : t.href);
      }}
    >
      <fieldset className="flex flex-wrap gap-1">
        <legend className="sr-only">Search in</legend>
        {TARGETS.map((x) => (
          <label key={x.id} className="cursor-pointer">
            <input type="radio" name={name} value={x.id} checked={target === x.id} onChange={() => setTarget(x.id)} className="peer sr-only" />
            <span className="inline-flex min-h-9 items-center rounded border border-line px-3 text-sm text-muted peer-checked:border-ink peer-checked:font-medium peer-checked:text-ink peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand-green hover:text-ink">
              {x.label}
            </span>
          </label>
        ))}
      </fieldset>
      <div className="flex flex-col gap-2 sm:flex-row">
        <SearchInput label={`Search ${t.label.toLowerCase()}`} value={text} onChange={setText} placeholder={t.placeholder} className="flex-1" />
        <Button type="submit">Search</Button>
      </div>
    </form>
  );
}
