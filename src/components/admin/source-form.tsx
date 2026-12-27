"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, Choice, Field, Input, Notice, Select, Textarea } from "@/components/ui";
import {
  CADENCE_LABELS,
  PRODUCT_LABELS,
  PRODUCTS,
  REFRESH_CADENCES,
  USAGE_LABELS,
  USAGE_PERMISSIONS,
  type DataSource,
  type FieldErrors,
  type SourceInput,
} from "@/lib/data-sources/model";


const blank: SourceInput = {
  dataKind: "real",
  name: "",
  product: "b2b",
  description: null,
  owner: "",
  collectionMethod: "",
  collectedOn: null,
  usagePermission: "pending",
  usageNotes: null,
  publishAllowed: false,
  refreshCadence: "one_off",
  status: "active",
};

function fromSource(s: DataSource): SourceInput {
  return {
    dataKind: s.dataKind,
    name: s.name,
    product: s.product,
    description: s.description,
    owner: s.owner,
    collectionMethod: s.collectionMethod,
    collectedOn: s.collectedOn,
    usagePermission: s.usagePermission,
    usageNotes: s.usageNotes,
    publishAllowed: s.publishAllowed,
    refreshCadence: s.refreshCadence,
    status: s.status,
  };
}

export function SourceForm({ source }: { source?: DataSource }) {
  const router = useRouter();
  const editing = Boolean(source);
  const [values, setValues] = useState<SourceInput>(source ? fromSource(source) : blank);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);

  const set = <K extends keyof SourceInput>(k: K, v: SourceInput[K]) => {
    setSaved(false);
    setValues((prev) => {
      const next = { ...prev, [k]: v };
      // Publishing needs approved usage, so withdrawing approval also blocks publishing.
      if (k === "usagePermission" && v !== "approved") next.publishAllowed = false;
      return next;
    });
  };

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErrors({});
    try {
      const res = await fetch(source ? `/api/admin/data-sources/${source.id}` : "/api/admin/data-sources", {
        method: source ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(source ? { ...values, version: source.version } : values),
      });
      const data = (await res.json().catch(() => null)) as { source?: DataSource; errors?: FieldErrors } | null;
      if (res.ok && data?.source) {
        if (editing) {
          setSaved(true);
          router.refresh();
        } else {
          router.push(`/admin/data-sources/${data.source.id}`);
        }
      } else {
        setErrors(data?.errors ?? { form: "Couldn't save. Try again." });
      }
    } catch {
      setErrors({ form: "Couldn't reach the server. Check your connection and try again." });
    }
    setBusy(false);
  }

  const e = (k: keyof FieldErrors) => errors[k] ?? null;

  return (
    <form onSubmit={submit} className="max-w-2xl space-y-8" noValidate>
      <fieldset className="space-y-5">
        <legend className="mb-1 text-base font-semibold">About the source</legend>

        <Field label="Name" error={e("name")} required>
          <Input value={values.name} onChange={(ev) => set("name", ev.target.value)} maxLength={120} />
        </Field>

        <Field label="Product" error={e("product")} hint={editing ? "The product can't be changed after a source is created." : undefined}>
          <Select value={values.product} onChange={(ev) => set("product", ev.target.value as SourceInput["product"])} disabled={editing}>
            {PRODUCTS.map((p) => (
              <option key={p} value={p}>
                {PRODUCT_LABELS[p]}
              </option>
            ))}
          </Select>
        </Field>

        <Field
          label="Real or synthetic"
          error={e("dataKind")}
          hint={editing ? "Can't be changed after a source is created." : "Synthetic = fictional test records only. Real = your own collected data; it needs approved usage before publishing."}
        >
          <Select value={values.dataKind ?? "real"} onChange={(ev) => set("dataKind", ev.target.value as SourceInput["dataKind"])} disabled={editing}>
            <option value="real">Real data</option>
            <option value="synthetic">Synthetic test data (fictional)</option>
          </Select>
        </Field>

        <Field label="Description" optional error={e("description")}>
          <Textarea rows={2} value={values.description ?? ""} onChange={(ev) => set("description", ev.target.value || null)} maxLength={2000} />
        </Field>

        <Field label="Owner" error={e("owner")} required>
          <Input value={values.owner} onChange={(ev) => set("owner", ev.target.value)} maxLength={120} placeholder="Who is responsible for this data" />
        </Field>
      </fieldset>

      <fieldset className="space-y-5">
        <legend className="mb-1 text-base font-semibold">Collection</legend>

        <Field label="How the data was collected" error={e("collectionMethod")} required>
          <Textarea rows={3} value={values.collectionMethod} onChange={(ev) => set("collectionMethod", ev.target.value)} maxLength={2000} />
        </Field>

        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Collected on" optional error={e("collectedOn")}>
            <Input type="date" value={values.collectedOn ?? ""} onChange={(ev) => set("collectedOn", ev.target.value || null)} />
          </Field>
          <Field label="Refresh cadence" error={e("refreshCadence")}>
            <Select value={values.refreshCadence} onChange={(ev) => set("refreshCadence", ev.target.value as SourceInput["refreshCadence"])}>
              {REFRESH_CADENCES.map((c) => (
                <option key={c} value={c}>
                  {CADENCE_LABELS[c]}
                </option>
              ))}
            </Select>
          </Field>
        </div>
      </fieldset>

      <fieldset className="space-y-5">
        <legend className="mb-1 text-base font-semibold">Usage and publishing</legend>

        <Field label="Usage permission" error={e("usagePermission")}>
          <Select value={values.usagePermission} onChange={(ev) => set("usagePermission", ev.target.value as SourceInput["usagePermission"])}>
            {USAGE_PERMISSIONS.map((u) => (
              <option key={u} value={u}>
                {USAGE_LABELS[u]}
              </option>
            ))}
          </Select>
        </Field>

        <Field label="Usage notes" optional error={e("usageNotes")}>
          <Textarea rows={2} value={values.usageNotes ?? ""} onChange={(ev) => set("usageNotes", ev.target.value || null)} maxLength={2000} />
        </Field>

        <div className="space-y-2 rounded border border-line p-4">
          <Choice
            label="Allow records from this source to be published"
            description={
              values.usagePermission === "approved"
                ? "Published records become searchable and exportable by customers once the product launches."
                : "Available once usage is approved. Until then, records from this source stay unpublished."
            }
            checked={values.publishAllowed}
            disabled={values.usagePermission !== "approved"}
            onChange={(ev) => set("publishAllowed", ev.target.checked)}
          />
          {errors.publishAllowed && <p className="text-xs font-medium text-danger">{errors.publishAllowed}</p>}
        </div>

        {editing && (
          <Choice
            label="Archived"
            description="No new imports can be started for an archived source."
            checked={values.status === "archived"}
            onChange={(ev) => set("status", ev.target.checked ? "archived" : "active")}
          />
        )}
      </fieldset>

      {errors.form && <Notice tone="error" title={errors.form} />}

      <div className="flex items-center gap-4">
        <Button type="submit" busy={busy}>
          {editing ? "Save changes" : "Add data source"}
        </Button>
        {saved && (
          <span role="status" className="text-sm text-brand-green-hover">
            Changes saved
          </span>
        )}
      </div>
    </form>
  );
}
