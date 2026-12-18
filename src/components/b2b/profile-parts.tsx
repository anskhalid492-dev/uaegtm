// Small presentational pieces shared by the contact and company profiles.
import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { DescriptionList, EmptyState, Icon, StatusBadge } from "@/components/ui";
import { FUNCTIONS, SENIORITY } from "@/lib/b2b/labels";
import type { Derived, PersonRef } from "@/lib/b2b/profiles";

const DATE = new Intl.DateTimeFormat("en-GB", { month: "short", year: "numeric", timeZone: "Asia/Dubai" });
export const seenDate = (iso: string) => DATE.format(new Date(iso));
export const capital = (s: string) => s.replace(/\b\w/g, (c) => c.toUpperCase());
export const seniorityLabel = (v: string | null) => (v ? (SENIORITY.find((o) => o.id === v)?.label ?? v) : null);
const REGIONS = new Intl.DisplayNames(["en"], { type: "region" });
/** "Dubai, Dubai, AE" → "Dubai, United Arab Emirates": country codes named, repeated parts dropped. */
export function placeLabel(parts: (string | null | undefined)[]): string {
  const named = parts.filter((x): x is string => !!x).map((x) => (/^[A-Z]{2}$/.test(x) ? (REGIONS.of(x) ?? x) : x));
  return named.filter((x, i) => named.findIndex((y) => y.toLowerCase() === x.toLowerCase()) === i).join(", ");
}
export const functionLabel = (v: string | null) => (v ? (FUNCTIONS.find((o) => o.id === v)?.label ?? v) : null);

/** Label/value facts of a record (W0 DescriptionList, two columns from 640px). Empty values are left out. */
export function Facts({ rows }: { rows: [string, React.ReactNode][] }) {
  const shown = rows.filter(([, v]) => v !== null && v !== undefined && v !== "");
  return <DescriptionList columns={2} items={shown.map(([term, value]) => ({ term, value }))} />;
}

/** A derived value says whether the source gave it or a rule read it from the job title. */
export function DerivedValue({ d, label }: { d: Derived; label: string | null }) {
  if (!d.value) return null;
  return (
    <span>
      {label ?? d.value} <span className="text-xs text-muted">{d.method === "rule" ? "(from job title)" : "(from source)"}</span>
    </span>
  );
}

/** Contact details: only whether each kind is on file. Values stay locked (reveals are not available yet). */
export function OnFileList({ items }: { items: [string, boolean, LucideIcon?][] }) {
  return (
    <ul className="divide-y divide-line text-sm">
      {items.map(([label, on, icon]) => (
        <li key={label} className="flex items-center justify-between gap-3 py-2.5">
          <span className="flex items-center gap-2">
            {icon && <Icon icon={icon} className="text-muted" />}
            {label}
          </span>
          {on ? <StatusBadge tone="neutral">On file · locked</StatusBadge> : <span className="text-muted">Not on file</span>}
        </li>
      ))}
    </ul>
  );
}

/** People at a company. `searchHref` opens People search filtered to the company when there are more than shown. */
export function PeopleList({ people, total, empty, searchHref }: { people: PersonRef[]; total: number; empty: string; searchHref?: string }) {
  if (!people.length) return <EmptyState title={empty} />;
  return (
    <>
      <ul className="divide-y divide-line text-sm">
        {people.map((p) => (
          <li key={p.id} className="flex flex-wrap items-baseline justify-between gap-2 py-2">
            <Link href={`/app/people/${p.id}`} className="font-medium text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink">
              {p.name}
            </Link>
            <span className="text-muted">{[p.title, seniorityLabel(p.seniority)].filter(Boolean).join(" · ")}</span>
          </li>
        ))}
      </ul>
      {(total > people.length || searchHref) && (
      <p className="mt-2 flex flex-wrap gap-x-3 text-sm text-muted">
        {total > people.length && <span>Showing {people.length.toLocaleString("en-US")} of {total.toLocaleString("en-US")}.</span>}
        {searchHref && (
          <Link href={searchHref} className="font-medium text-brand-green hover:underline">
            Open in People search
          </Link>
        )}
      </p>
      )}
    </>
  );
}
