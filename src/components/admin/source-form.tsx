"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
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

const field = "block w-full rounded border border-line-strong bg-white px-3 py-2 text-sm text-ink focus:border-brand-green focus:outline-none";
const labelText = "text-sm font-medium";
const hint = "text-xs text-muted";

const blank: SourceInput = {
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

  const err = (k: keyof FieldErrors) =>
    errors[k] ? (
      <p id={`${k}-error`} className="text-xs text-danger">
        {errors[k]}
      </p>
    ) : null;
  const described = (k: keyof FieldErrors) => (errors[k] ? `${k}-error` : undefined);

  return (
    <form onSubmit={submit} className="max-w-2xl space-y-8" noValidate>
      <fieldset className="space-y-5">
        <legend className="mb-1 text-base font-semibold">About the source</legend>

        <label className="block space-y-1.5">
          <span className={labelText}>Name</span>
          <input className={field} value={values.name} onChange={(e) => set("name", e.target.value)} maxLength={120} required aria-describedby={described("name")} />
          {err("name")}
        </label>

        <label className="block space-y-1.5">
          <span className={labelText}>Product</span>
          <select
            className={field}
            value={values.product}
            onChange={(e) => set("product", e.target.value as SourceInput["product"])}
            disabled={editing}
            aria-describedby={described("product")}
          >
            {PRODUCTS.map((p) => (
              <option key={p} value={p}>
                {PRODUCT_LABELS[p]}
              </option>
            ))}
          </select>
          {editing && <span className={hint}>The product can&apos;t be changed after a source is created.</span>}
          {err("product")}
        </label>

        <label className="block space-y-1.5">
          <span className={labelText}>Description <span className="font-normal text-muted">(optional)</span></span>
          <textarea className={field} rows={2} value={values.description ?? ""} onChange={(e) => set("description", e.target.value || null)} maxLength={2000} />
          {err("description")}
        </label>

        <label className="block space-y-1.5">
          <span className={labelText}>Owner</span>
          <input className={field} value={values.owner} onChange={(e) => set("owner", e.target.value)} maxLength={120} placeholder="Who is responsible for this data" aria-describedby={described("owner")} />
          {err("owner")}
        </label>
      </fieldset>

      <fieldset className="space-y-5">
        <legend className="mb-1 text-base font-semibold">Collection</legend>

        <label className="block space-y-1.5">
          <span className={labelText}>How the data was collected</span>
          <textarea
            className={field}
            rows={3}
            value={values.collectionMethod}
            onChange={(e) => set("collectionMethod", e.target.value)}
            maxLength={2000}
            aria-describedby={described("collectionMethod")}
          />
          {err("collectionMethod")}
        </label>

        <div className="grid gap-5 sm:grid-cols-2">
          <label className="block space-y-1.5">
            <span className={labelText}>Collected on <span className="font-normal text-muted">(optional)</span></span>
            <input type="date" className={field} value={values.collectedOn ?? ""} onChange={(e) => set("collectedOn", e.target.value || null)} aria-describedby={described("collectedOn")} />
            {err("collectedOn")}
          </label>
          <label className="block space-y-1.5">
            <span className={labelText}>Refresh cadence</span>
            <select className={field} value={values.refreshCadence} onChange={(e) => set("refreshCadence", e.target.value as SourceInput["refreshCadence"])}>
              {REFRESH_CADENCES.map((c) => (
                <option key={c} value={c}>
                  {CADENCE_LABELS[c]}
                </option>
              ))}
            </select>
            {err("refreshCadence")}
          </label>
        </div>
      </fieldset>

      <fieldset className="space-y-5">
        <legend className="mb-1 text-base font-semibold">Usage and publishing</legend>

        <label className="block space-y-1.5">
          <span className={labelText}>Usage permission</span>
          <select className={field} value={values.usagePermission} onChange={(e) => set("usagePermission", e.target.value as SourceInput["usagePermission"])}>
            {USAGE_PERMISSIONS.map((u) => (
              <option key={u} value={u}>
                {USAGE_LABELS[u]}
              </option>
            ))}
          </select>
          {err("usagePermission")}
        </label>

        <label className="block space-y-1.5">
          <span className={labelText}>Usage notes <span className="font-normal text-muted">(optional)</span></span>
          <textarea className={field} rows={2} value={values.usageNotes ?? ""} onChange={(e) => set("usageNotes", e.target.value || null)} maxLength={2000} />
          {err("usageNotes")}
        </label>

        <div className="space-y-1.5 rounded border border-line p-4">
          <label className="flex items-start gap-3">
            <input
              type="checkbox"
              className="mt-0.5 h-4 w-4 accent-brand-green"
              checked={values.publishAllowed}
              disabled={values.usagePermission !== "approved"}
              onChange={(e) => set("publishAllowed", e.target.checked)}
              aria-describedby="publish-hint"
            />
            <span className={labelText}>Allow records from this source to be published</span>
          </label>
          <p id="publish-hint" className={`${hint} pl-7`}>
            {values.usagePermission === "approved"
              ? "Published records become searchable and exportable by customers once the product launches."
              : "Available once usage is approved. Until then, records from this source stay unpublished."}
          </p>
          {err("publishAllowed")}
        </div>

        {editing && (
          <label className="flex items-center gap-3">
            <input type="checkbox" className="h-4 w-4 accent-brand-green" checked={values.status === "archived"} onChange={(e) => set("status", e.target.checked ? "archived" : "active")} />
            <span className={labelText}>Archived</span>
            <span className={hint}>No new imports can be started for an archived source.</span>
          </label>
        )}
      </fieldset>

      {errors.form && (
        <p role="alert" className="rounded border border-danger bg-danger-tint px-3 py-2 text-sm text-danger">
          {errors.form}
        </p>
      )}

      <div className="flex items-center gap-4">
        <button
          type="submit"
          disabled={busy}
          className="rounded bg-brand-green px-4 py-2 text-sm font-medium text-white hover:bg-brand-green-hover disabled:opacity-60"
        >
          {busy ? "Saving…" : editing ? "Save changes" : "Add data source"}
        </button>
        {saved && (
          <span role="status" className="text-sm text-brand-green-hover">
            Changes saved
          </span>
        )}
      </div>
    </form>
  );
}
