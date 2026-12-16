// Small presentational pieces shared by the contact and company profiles.
import Link from "next/link";
import { EmptyState, Notice, StatusBadge } from "@/components/ui";
import { FUNCTIONS, SENIORITY } from "@/components/search/b2b-search";
import type { Derived, PersonRef } from "@/lib/b2b/profiles";

const DATE = new Intl.DateTimeFormat("en-GB", { month: "short", year: "numeric", timeZone: "Asia/Dubai" });
export const seenDate = (iso: string) => DATE.format(new Date(iso));
export const capital = (s: string) => s.replace(/\b\w/g, (c) => c.toUpperCase());
export const seniorityLabel = (v: string | null) => (v ? (SENIORITY.find((o) => o.id === v)?.label ?? v) : null);
export const functionLabel = (v: string | null) => (v ? (FUNCTIONS.find((o) => o.id === v)?.label ?? v) : null);

export function Facts({ rows }: { rows: [string, React.ReactNode][] }) {
  const shown = rows.filter(([, v]) => v !== null && v !== undefined && v !== "");
  return (
    <dl className="grid grid-cols-1 gap-x-8 gap-y-2 text-sm sm:grid-cols-2">
      {shown.map(([k, v]) => (
        <div key={k} className="flex justify-between gap-4 border-b border-line py-1.5">
          <dt className="text-muted">{k}</dt>
          <dd className="text-right">{v}</dd>
        </div>
      ))}
    </dl>
  );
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
export function OnFileList({ items }: { items: [string, boolean][] }) {
  return (
    <ul className="divide-y divide-line text-sm">
      {items.map(([label, on]) => (
        <li key={label} className="flex items-center justify-between gap-3 py-2">
          <span>{label}</span>
          {on ? <StatusBadge tone="neutral">On file · locked</StatusBadge> : <span className="text-muted">Not on file</span>}
        </li>
      ))}
    </ul>
  );
}

export function PeopleList({ people, total, empty }: { people: PersonRef[]; total: number; empty: string }) {
  if (!people.length) return <EmptyState title={empty} />;
  return (
    <>
      <ul className="divide-y divide-line text-sm">
        {people.map((p) => (
          <li key={p.id} className="flex flex-wrap items-baseline justify-between gap-2 py-2">
            <Link href={`/app/people/${p.id}`} className="font-medium text-primary hover:underline">
              {p.name}
            </Link>
            <span className="text-muted">{[p.title, seniorityLabel(p.seniority)].filter(Boolean).join(" · ")}</span>
          </li>
        ))}
      </ul>
      {total > people.length && <p className="mt-2 text-sm text-muted">Showing {people.length.toLocaleString("en-US")} of {total.toLocaleString("en-US")}.</p>}
    </>
  );
}

export function LoadProblem({ state, what }: { state: "not_found" | "rate_limited" | "unavailable"; what: string }) {
  if (state === "not_found") return <EmptyState title={`This ${what} isn't available`} body="It may have been removed, or it isn't published." action={<Link href={what === "person" ? "/app/people" : "/app/companies"} className="text-primary hover:underline">Back to search</Link>} />;
  return (
    <Notice tone="warn" title={state === "rate_limited" ? "Slow down a little" : "Temporarily unavailable"}>
      {state === "rate_limited" ? "You've opened many profiles in a short time. Wait a few seconds and reload." : "We couldn't load this profile right now. Reload in a moment."}
    </Notice>
  );
}
