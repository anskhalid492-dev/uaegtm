"use client";

// Opportunity Finder pieces (founder approval 2026-12-20): the opportunity picker, why a business
// matches (filter match, fact and labelled inference), and factual on-file counts with the
// contributing fields on hover. No scores.

import { Info } from "lucide-react";
import { cx, Icon, Tooltip } from "@/components/ui";
import { applyOpportunity, OPPORTUNITIES, opportunityOf, type Count, type Reason } from "@/lib/opportunities/model";

export function OpportunityPicker({ search, has, hasNot, onPick }: { search: string; has: string[]; hasNot: string[]; onPick: (next: string) => void }) {
  const active = opportunityOf(has, hasNot);
  return (
    <div className="rounded-xl border border-line bg-white p-3 sm:p-4">
      <fieldset>
        <legend className="text-[14px] font-semibold">Find businesses that may need…</legend>
        <div role="radiogroup" aria-label="Opportunity" className="mt-2.5 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {OPPORTUNITIES.map((o) => {
            const on = o.id === active.id;
            return (
              <button
                key={o.id}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => onPick(applyOpportunity(search, o))}
                className={cx(
                  "rounded-lg border px-3 py-2.5 text-start transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-green",
                  on ? "border-brand-green bg-[#f1f8f4]" : "border-line bg-white hover:border-[#8cc5a3]",
                )}
              >
                <span className={cx("block text-[14px] font-semibold", on && "text-[#0b5d2e]")}>{o.title}</span>
                <span className="block text-[12.5px] text-muted">{o.forWhom}</span>
              </button>
            );
          })}
        </div>
      </fieldset>
      <p className="mt-3 flex items-start gap-1.5 text-[12.5px] text-muted">
        <Icon icon={Info} className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        {active.id === "custom"
          ? "Use Has and Doesn't have in Contact availability and Online presence to describe the businesses you want. "
          : ""}
        Based only on what UAEGTM has on file. &ldquo;Not on file&rdquo; means we have no record of it, not that the business doesn&rsquo;t have one.
      </p>
    </div>
  );
}

const KIND: Record<Reason["kind"], string> = { match: "Matches", fact: "Fact", inference: "Possible need (inference)" };

export function WhyItMatches({ reasons, compact = false }: { reasons: Reason[]; compact?: boolean }) {
  if (!reasons.length) return <span className="text-muted">Matches your filters</span>;
  return (
    <ul className={cx("space-y-0.5", compact ? "text-[12.5px]" : "text-[13px]")}>
      {reasons.map((r) => (
        <li key={`${r.kind}-${r.text}`} className={cx(r.kind === "inference" && "italic text-muted")}>
          <span className="sr-only">{KIND[r.kind]}: </span>
          {r.kind === "inference" ? <span aria-hidden>Possible need: </span> : null}
          {r.text}
        </li>
      ))}
    </ul>
  );
}

/** "3 of 4" with the fields that are and aren't on file on hover and focus (and for screen readers). */
export function OnFileCount({ label, count }: { label: string; count: Count }) {
  const total = count.on.length + count.off.length;
  const detail = `${label}. On file: ${count.on.join(", ") || "none"}. Not on file: ${count.off.join(", ") || "none"}.`;
  return (
    <Tooltip content={detail}>
      <button type="button" className="rounded-sm text-[13px] tabular-nums underline decoration-dotted underline-offset-2 focus-visible:outline-2 focus-visible:outline-brand-green" aria-label={`${count.on.length} of ${total}. ${detail}`}>
        {count.on.length} of {total}
      </button>
    </Tooltip>
  );
}
