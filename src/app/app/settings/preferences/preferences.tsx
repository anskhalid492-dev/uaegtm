"use client";

import { Check } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { act } from "@/components/app/act";
import { Button, cx, DescriptionList, Field, Icon, Notice, Select, useToast } from "@/components/ui";
import { ALL_UAE, DEFAULT_SEARCH_LABELS, DEFAULT_SEARCHES, PAGE_SIZE_CHOICES } from "@/lib/account/preferences-shared";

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
      <section aria-label="Fixed settings" className="rounded-lg border border-line px-4 py-3">
        <DescriptionList
          columns={2}
          items={[
            { term: "Language", value: "English" },
            { term: "Timezone", value: "UAE time (Asia/Dubai)" },
            { term: "Date format", value: "18 Dec 2026, 14:05" },
          ]}
        />
      </section>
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
