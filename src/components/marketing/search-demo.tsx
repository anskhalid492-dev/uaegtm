"use client";

import { ArrowRight, Info } from "lucide-react";
import { useMemo, useState } from "react";
import { buttonClass } from "@/components/ui";
import { Channels } from "./mocks";

// A labelled illustration (C-97): it filters a small fixed sample in the browser and never queries the
// database. "Explore matching data" opens the real search in the app with the same choices.

type Kind = "companies" | "people" | "local";
type Row = { name: string; detail: string; emirate: string; industry: string; kind: Kind; title?: string; on: ("website" | "phone" | "email" | "whatsapp" | "social")[] };

const SAMPLE: Row[] = [
  { kind: "companies", name: "Marsa Key Realty", detail: "Brokerage · 51–200 · Managing Director on file", emirate: "AE-DU", industry: "real estate", title: "Managing Director", on: ["website", "phone", "email"] },
  { kind: "companies", name: "Palm Row Developments", detail: "Developer · 201–500 · Managing Director on file", emirate: "AE-DU", industry: "real estate", title: "Managing Director", on: ["website", "phone", "social"] },
  { kind: "companies", name: "Saadiyat Lane Properties", detail: "Property management · 11–50", emirate: "AE-AZ", industry: "real estate", on: ["website", "email"] },
  { kind: "companies", name: "Sahil Freightworks", detail: "Freight · 51–200 · Managing Director on file", emirate: "AE-DU", industry: "logistics", title: "Managing Director", on: ["website", "phone", "email", "social"] },
  { kind: "companies", name: "Mirqab Cloud Systems", detail: "Software · 11–50 · Founder on file", emirate: "AE-DU", industry: "technology", title: "Founder", on: ["website", "email", "social"] },
  { kind: "companies", name: "Qamar Build Partners", detail: "Contractor · 201–500 · Managing Director on file", emirate: "AE-AZ", industry: "construction", title: "Managing Director", on: ["website", "phone", "social"] },
  { kind: "people", name: "Khalid A.", detail: "Managing Director · Marsa Key Realty", emirate: "AE-DU", industry: "real estate", title: "Managing Director", on: ["email", "phone"] },
  { kind: "people", name: "Sara M.", detail: "Managing Director · Palm Row Developments", emirate: "AE-DU", industry: "real estate", title: "Managing Director", on: ["email"] },
  { kind: "people", name: "Rahul S.", detail: "Founder · Mirqab Cloud Systems", emirate: "AE-DU", industry: "technology", title: "Founder", on: ["email", "social"] },
  { kind: "people", name: "Omar H.", detail: "Managing Director · Sahil Freightworks", emirate: "AE-DU", industry: "logistics", title: "Managing Director", on: ["email", "phone"] },
  { kind: "people", name: "Elena V.", detail: "CEO · Saadiyat Lane Properties", emirate: "AE-AZ", industry: "real estate", title: "CEO", on: ["email"] },
  { kind: "local", name: "Bayview Letting Office", detail: "Real estate agency · Dubai Marina", emirate: "AE-DU", industry: "real estate", on: ["phone", "whatsapp", "social"] },
  { kind: "local", name: "Al Majaz Homes", detail: "Real estate agency · Al Majaz", emirate: "AE-SH", industry: "real estate", on: ["phone", "whatsapp"] },
  { kind: "local", name: "Nakhla Coffee Roasters", detail: "Café · Al Quoz", emirate: "AE-DU", industry: "hospitality", on: ["phone", "social"] },
];

const EMIRATES = [["AE-DU", "Dubai"], ["AE-AZ", "Abu Dhabi"], ["AE-SH", "Sharjah"]] as const;
const INDUSTRIES = [["real estate", "Real estate"], ["technology", "Technology"], ["logistics", "Logistics"], ["construction", "Construction"], ["hospitality", "Hospitality"]] as const;
const KINDS = [["companies", "Companies"], ["people", "Professionals"], ["local", "Local businesses"]] as const;
const TITLES = [["Managing Director", "Managing Director"], ["Founder", "Founder"], ["CEO", "CEO"], ["", "Any job title"]] as const;

function Select({ id, label, value, onChange, options, disabled }: { id: string; label: string; value: string; onChange: (v: string) => void; options: readonly (readonly [string, string])[]; disabled?: boolean }) {
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="block text-xs font-medium text-muted">{label}</label>
      <select id={id} aria-label={label} value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)} className="mt-1.5 h-11 w-full rounded border border-line-strong bg-white px-3 text-sm text-ink disabled:bg-surface disabled:text-muted">
        {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </div>
  );
}

export function SearchDemo({ appBase }: { appBase: string }) {
  const [emirate, setEmirate] = useState("AE-DU");
  const [industry, setIndustry] = useState("real estate");
  const [kind, setKind] = useState<Kind>("companies");
  const [title, setTitle] = useState("Managing Director");
  const titled = kind !== "local";

  const rows = useMemo(() => SAMPLE.filter((r) => r.kind === kind && r.emirate === emirate && r.industry === industry && (!titled || !title || r.title === title)), [emirate, industry, kind, title, titled]);

  const href = useMemo(() => {
    const p = new URLSearchParams({ emirate });
    if (kind === "people") {
      if (title) p.set("title", title);
      return `${appBase}/app/people?${p}`;
    }
    p.set("q", industry);
    return `${appBase}/app/${kind === "companies" ? "companies" : "search"}?${p}`;
  }, [appBase, emirate, industry, kind, title]);

  return (
    <div className="overflow-hidden rounded-md border border-line-strong bg-white">
      <div className="grid gap-4 border-b border-line p-5 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_1fr_auto] lg:items-end">
        <Select id="demo-emirate" label="Location" value={emirate} onChange={setEmirate} options={EMIRATES} />
        <Select id="demo-industry" label="Industry" value={industry} onChange={setIndustry} options={INDUSTRIES} />
        <Select id="demo-kind" label="Business type" value={kind} onChange={(v) => setKind(v as Kind)} options={KINDS} />
        <Select id="demo-title" label="Job title" value={titled ? title : ""} onChange={setTitle} options={titled ? TITLES : [["", "Not used for local businesses"]]} disabled={!titled} />
        <a href={href} className={buttonClass({ className: "h-11 px-5 text-sm" })}>
          Explore Matching Data
          <ArrowRight size={16} aria-hidden />
        </a>
      </div>
      <div aria-live="polite">
        <p className="flex items-start gap-2 bg-surface px-5 py-3 text-xs leading-5 text-muted">
          <Info size={14} aria-hidden className="mt-0.5 shrink-0" />
          <span>
            Illustration with {SAMPLE.length} fictional sample records, filtered in your browser. It doesn&apos;t search the UAEGTM database. <strong className="font-medium text-ink">{rows.length === 1 ? "1 sample record matches." : `${rows.length} sample records match.`}</strong>
          </span>
        </p>
        {rows.length ? (
          <ul className="divide-y divide-line">
            {rows.map((r) => (
              <li key={r.name} className="flex items-center gap-4 px-5 py-3.5">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-ink">{r.name}</span>
                  <span className="block truncate text-xs text-muted">{r.detail}</span>
                </span>
                <Channels on={r.on} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="px-5 py-8 text-center text-sm text-muted">No sample record matches this combination. Try another one, or use Explore Matching Data to search UAEGTM.</p>
        )}
      </div>
    </div>
  );
}
