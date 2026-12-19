"use client";
// Workspace targeting controls shared by onboarding (steps 3 and 4) and Settings → Preferences:
// target market, multi-select rows (business types, contact levels) and keyword chips.
// They describe preferences only; nothing here limits what a workspace can search.

import { Check, ChevronDown, X, type LucideIcon } from "lucide-react";
import { useId, useState } from "react";
import { cx, Icon } from "@/components/ui";
import { ALL_UAE } from "@/lib/account/preferences-shared";

type Option = { id: string; label: string };

/** "All UAE" or a set of emirates. An empty value with "Select emirates" chosen is a validation error for the caller. */
export function MarketPicker({ value, onChange, emirates, disabled, error }: { value: string[]; onChange: (v: string[]) => void; emirates: Option[]; disabled?: boolean; error?: string }) {
  const [mode, setMode] = useState<"all" | "some">(value.length && !value.includes(ALL_UAE) ? "some" : "all");
  const errId = useId();
  const pickAll = () => {
    setMode("all");
    onChange([ALL_UAE]);
  };
  const pickSome = () => {
    setMode("some");
    onChange(value.filter((v) => v !== ALL_UAE));
  };
  const toggle = (id: string) => onChange(value.includes(id) ? value.filter((x) => x !== id) : [...value.filter((x) => x !== ALL_UAE), id]);
  const row = (on: boolean) => cx("relative flex cursor-pointer items-start gap-3 rounded-lg border px-4 py-3.5", on ? "border-mint-line bg-mint" : "border-line bg-white hover:border-line-strong", disabled && "cursor-default opacity-70");
  return (
    <fieldset aria-describedby={error ? errId : undefined} disabled={disabled} className="space-y-2.5">
      <legend className="sr-only">Target market</legend>
      <label className={row(mode === "all" && value.includes(ALL_UAE))}>
        <input type="radio" name="market-mode" checked={mode === "all" && value.includes(ALL_UAE)} onChange={pickAll} className="mt-0.5 h-[18px] w-[18px] shrink-0 accent-[var(--color-forest)]" />
        <span>
          <span className="block font-semibold">All UAE</span>
          <span className="block text-sm text-muted">Search across all seven emirates</span>
        </span>
      </label>
      <div className={row(mode === "some")}>
        <label className="flex flex-1 cursor-pointer items-start gap-3">
          <input type="radio" name="market-mode" checked={mode === "some"} onChange={pickSome} className="mt-0.5 h-[18px] w-[18px] shrink-0 accent-[var(--color-forest)]" />
          <span>
            <span className="block font-semibold">Select emirates</span>
            <span className="block text-sm text-muted">Choose one or more</span>
          </span>
        </label>
      </div>
      {mode === "some" && (
        <fieldset className="grid grid-cols-2 gap-x-4 gap-y-2.5 rounded-lg border border-mint-line bg-mint/60 px-4 py-3.5 sm:grid-cols-3">
          <legend className="sr-only">Emirates</legend>
          {emirates.map((e) => (
            <label key={e.id} className="flex cursor-pointer items-center gap-2 text-[14.5px]">
              <input type="checkbox" checked={value.includes(e.id)} onChange={() => toggle(e.id)} className="h-4 w-4 shrink-0 accent-[var(--color-forest)]" />
              {e.label}
            </label>
          ))}
        </fieldset>
      )}
      {error && (
        <p id={errId} className="text-sm font-medium text-danger">
          {error}
        </p>
      )}
    </fieldset>
  );
}

/** A row with a title, a short description and a "N selected" button that opens a checklist below it. */
export function MultiPick({ icon, title, description, options, value, onChange, disabled }: { icon: LucideIcon; title: string; description: string; options: Option[]; value: string[]; onChange: (v: string[]) => void; disabled?: boolean }) {
  const [open, setOpen] = useState(false);
  const panel = useId();
  const head = useId();
  const toggle = (id: string) => onChange(value.includes(id) ? value.filter((x) => x !== id) : [...value, id]);
  const summary = value.length === 0 ? "None selected" : `${value.length} selected`;
  return (
    <div className="py-4">
      <div className="flex items-center gap-3.5">
        <span aria-hidden className="grid h-10 w-10 shrink-0 place-items-center rounded-lg border border-mint-line bg-mint text-forest">
          <Icon icon={icon} className="h-5 w-5" />
        </span>
        <span className="min-w-0 flex-1">
          <span id={head} className="block font-semibold">
            {title}
          </span>
          <span className="block text-sm text-muted">{description}</span>
        </span>
        <button
          type="button"
          disabled={disabled}
          aria-expanded={open}
          aria-controls={panel}
          aria-label={`${title}: ${summary}`}
          onClick={() => setOpen((o) => !o)}
          className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-md border border-line-strong bg-white px-3 text-sm font-medium hover:border-ink disabled:opacity-60"
        >
          <span className={value.length ? "text-forest" : "text-muted"}>{summary}</span>
          <Icon icon={ChevronDown} className={cx("h-4 w-4 transition-transform", open && "rotate-180")} />
        </button>
      </div>
      {open && (
        <fieldset id={panel} aria-labelledby={head} className="mt-3 grid gap-x-4 gap-y-2 rounded-lg border border-line bg-surface px-4 py-3 sm:grid-cols-2">
          {options.map((o) => (
            <label key={o.id} className="flex cursor-pointer items-center gap-2 text-[14.5px]">
              <input type="checkbox" checked={value.includes(o.id)} onChange={() => toggle(o.id)} className="h-4 w-4 shrink-0 accent-[var(--color-forest)]" />
              {o.label}
            </label>
          ))}
        </fieldset>
      )}
    </div>
  );
}

/** Keywords as removable chips. Enter or a comma adds one; the server cleans them again. */
export function KeywordInput({ value, onChange, disabled, inputId }: { value: string[]; onChange: (v: string[]) => void; disabled?: boolean; inputId: string }) {
  const [draft, setDraft] = useState("");
  const add = (raw: string) => {
    const v = raw.trim().replace(/\s+/g, " ").slice(0, 40);
    if (v.length >= 2 && value.length < 20 && !value.some((x) => x.toLowerCase() === v.toLowerCase())) onChange([...value, v]);
    setDraft("");
  };
  return (
    <div className={cx("flex min-h-11 flex-wrap items-center gap-1.5 rounded-md border border-line-strong bg-white px-2 py-1.5 focus-within:border-forest", disabled && "opacity-70")}>
      <ul aria-label="Keywords" className="contents">
        {value.map((k) => (
          <li key={k} className="inline-flex h-7 items-center gap-1 rounded-md border border-line bg-surface pl-2.5 pr-1 text-sm">
            {k}
            <button type="button" disabled={disabled} aria-label={`Remove ${k}`} onClick={() => onChange(value.filter((x) => x !== k))} className="grid h-5 w-5 place-items-center rounded text-muted hover:bg-white hover:text-ink">
              <Icon icon={X} className="h-3.5 w-3.5" />
            </button>
          </li>
        ))}
      </ul>
      <input
        id={inputId}
        value={draft}
        disabled={disabled}
        maxLength={40}
        onChange={(e) => (e.target.value.endsWith(",") ? add(e.target.value.slice(0, -1)) : setDraft(e.target.value))}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            add(draft);
          } else if (e.key === "Backspace" && !draft && value.length) onChange(value.slice(0, -1));
        }}
        onBlur={() => draft.trim() && add(draft)}
        placeholder={value.length ? "" : "e.g. real estate, healthcare"}
        className="h-8 min-w-[10rem] flex-1 border-0 bg-transparent px-1 text-[15px] outline-none"
      />
    </div>
  );
}

/** A small "done" tick used in checklists. */
export function DoneTick() {
  return (
    <span aria-hidden className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-forest text-white">
      <Icon icon={Check} className="h-3 w-3" />
    </span>
  );
}
