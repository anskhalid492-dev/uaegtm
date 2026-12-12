"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { PRODUCT_LABELS, type Product } from "@/lib/data-sources/model";
import { api } from "@/lib/imports/browser/client";
import { buttonPrimary } from "./shared";

export function NewImportForm({ sources }: { sources: Array<{ id: string; name: string; product: Product }> }) {
  const router = useRouter();
  const [product, setProduct] = useState<Product>("b2b");
  const [sourceId, setSourceId] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const options = sources.filter((s) => s.product === product);

  async function start(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const r = await api<{ job: { id: string } }>("/api/admin/imports", { method: "POST", json: { sourceId } });
      router.push(`/admin/imports/${r.job.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't start the import.");
      setBusy(false);
    }
  }

  return (
    <form onSubmit={start} className="max-w-xl space-y-6">
      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">Product</legend>
        {(["b2b", "local", "creator"] as const).map((p) => (
          <label key={p} className={`flex items-center gap-3 text-sm ${p === "creator" ? "text-subtle" : ""}`}>
            <input
              type="radio"
              name="product"
              value={p}
              className="accent-brand-green"
              checked={product === p}
              disabled={p === "creator"}
              onChange={() => {
                setProduct(p);
                setSourceId("");
              }}
            />
            {PRODUCT_LABELS[p]}
            {p === "creator" && <span className="text-xs">(Phase 5)</span>}
          </label>
        ))}
      </fieldset>

      <label className="block space-y-1.5">
        <span className="text-sm font-medium">Data source</span>
        <select className="block w-full rounded border border-line-strong bg-white px-3 py-2 text-sm focus:border-brand-green focus:outline-none" value={sourceId} onChange={(e) => setSourceId(e.target.value)} required>
          <option value="">Choose a registered source…</option>
          {options.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
        {options.length === 0 && (
          <span className="block text-xs text-muted">
            No active sources for this product.{" "}
            <Link href="/admin/data-sources/new" className="font-medium text-brand-green hover:text-brand-green-hover">
              Register one first
            </Link>
            .
          </span>
        )}
      </label>

      {error && (
        <p role="alert" className="rounded border border-danger bg-danger-tint px-3 py-2 text-sm text-danger">
          {error}
        </p>
      )}
      <button type="submit" className={buttonPrimary} disabled={!sourceId || busy}>
        {busy ? "Starting…" : "Start import"}
      </button>
    </form>
  );
}
