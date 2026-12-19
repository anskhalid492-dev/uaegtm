"use client";

import { Check } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { act } from "@/components/app/act";
import { Button, cx, Field, Icon, Notice, Select, useToast } from "@/components/ui";
import { ALL_UAE, DATE_FORMATS, DEFAULT_SEARCH_LABELS, DEFAULT_SEARCHES, formatTimeFor, PAGE_SIZE_CHOICES, TIMEZONES, type TimePrefs } from "@/lib/account/preferences-shared";

type V = { defaultSearch: string; pageSize: string; targetEmirates: string[] };

export function PreferencesForm({ initial, emirates }: { initial: V; emirates: { id: string; label: string }[] }) {
  const router = useRouter();
  const { toast } = useToast();
  const [v, setV] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const dirty = JSON.stringify(v) !== JSON.stringify(initial);
  const toggle = (id: string) =>
    setV((s) => ({ ...s, targetEmirates: id === ALL_UAE ? (s.targetEmirates.includes(ALL_UAE) ? [] : [ALL_UAE]) : s.targetEmirates.includes(id) ? s.targetEmirates.filter((x) => x !== id) : [...s.targetEmirates.filter((x) => x !== ALL_UAE), id] }));

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const r = await act({ action: "preferences.update", defaultSearch: v.defaultSearch || null, pageSize: v.pageSize || null, targetEmirates: v.targetEmirates });
    setBusy(false);
    if (!r.ok) return setError(r.error);
    toast({ title: "Preferences saved" });
    router.refresh();
  }

  return (
    <form onSubmit={save} className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Default search type on Home" hint="Which search Habibi uses first.">
          <Select value={v.defaultSearch} onChange={(e) => setV({ ...v, defaultSearch: e.target.value })}>
            <option value="">Let Habibi choose</option>
            {DEFAULT_SEARCHES.map((d) => (
              <option key={d} value={d}>
                {DEFAULT_SEARCH_LABELS[d]}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Rows per search page" hint="Each search page can still change it.">
          <Select value={v.pageSize} onChange={(e) => setV({ ...v, pageSize: e.target.value })}>
            <option value="">50 (standard)</option>
            {PAGE_SIZE_CHOICES.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      <fieldset>
        <legend className="text-sm font-medium">Emirates you focus on</legend>
        <p className="text-xs text-muted">Shapes Habibi&rsquo;s examples only; you can always search everywhere.</p>
        <div className="mt-2.5 flex flex-wrap gap-2">
          {[{ id: ALL_UAE, label: "All UAE" }, ...emirates].map((e) => {
            const on = v.targetEmirates.includes(e.id);
            return (
              <label key={e.id} className={cx("inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-md border px-3 text-sm font-medium", on ? "border-brand-green bg-brand-green-tint text-[#0b5d2e]" : "border-line-strong hover:border-[#9aa39f]")}>
                <input type="checkbox" className="sr-only" checked={on} onChange={() => toggle(e.id)} />
                {on && <Icon icon={Check} className="h-3.5 w-3.5 text-brand-green" />}
                {e.label}
              </label>
            );
          })}
        </div>
      </fieldset>
      {error && <Notice tone="error">{error}</Notice>}
      <div className="flex gap-2">
        <Button type="submit" busy={busy} disabled={!dirty}>
          Save changes
        </Button>
        <Button type="button" variant="secondary" disabled={!dirty} onClick={() => setV(initial)}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

type T = { timezone: string; dateFormat: string; timeFormat: string };

/** Time zone and formats (C-81): used wherever the app shows a date or time to this person. */
export function TimeForm({ initial }: { initial: T }) {
  const router = useRouter();
  const { toast } = useToast();
  const [v, setV] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const dirty = JSON.stringify(v) !== JSON.stringify(initial);
  const sample = formatTimeFor(new Date().toISOString(), v as TimePrefs);
  return (
    <form
      className="space-y-4"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setError(null);
        const r = await act({ action: "time.update", ...v });
        setBusy(false);
        if (!r.ok) return setError(r.error);
        toast({ title: "Time settings saved" });
        router.refresh();
      }}
    >
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Time zone">
          <Select value={v.timezone} onChange={(e) => setV({ ...v, timezone: e.target.value })}>
            {TIMEZONES.map(([z, label]) => (
              <option key={z} value={z}>
                {label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Date format">
          <Select value={v.dateFormat} onChange={(e) => setV({ ...v, dateFormat: e.target.value })}>
            {Object.entries(DATE_FORMATS).map(([k, ex]) => (
              <option key={k} value={k}>
                {ex}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Time format">
          <Select value={v.timeFormat} onChange={(e) => setV({ ...v, timeFormat: e.target.value })}>
            <option value="24h">24-hour (14:05)</option>
            <option value="12h">12-hour (2:05 pm)</option>
          </Select>
        </Field>
      </div>
      <p className="text-sm">
        Now: <span className="font-medium tabular-nums">{sample}</span>
      </p>
      <div className="rounded-lg border border-line px-4 py-3 text-sm">
        <p className="font-medium">Language: English</p>
        <p className="text-xs text-muted">Arabic is planned. The interface isn&rsquo;t translated yet, so there&rsquo;s nothing to switch to.</p>
      </div>
      {error && <Notice tone="error">{error}</Notice>}
      <div className="flex gap-2">
        <Button type="submit" busy={busy} disabled={!dirty}>
          Save time settings
        </Button>
        <Button variant="secondary" disabled={!dirty} onClick={() => setV(initial)}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
