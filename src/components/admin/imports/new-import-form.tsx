"use client";

import { Button, Choice, Field, Notice, Select } from "@/components/ui";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { PRODUCT_LABELS, type Product } from "@/lib/data-sources/model";
import { api } from "@/lib/imports/browser/client";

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
      <fieldset className="space-y-2.5">
        <legend className="mb-1 text-sm font-medium">Product</legend>
        {(["b2b", "local", "creator"] as const).map((p) => (
          <Choice
            key={p}
            type="radio"
            name="product"
            value={p}
            label={PRODUCT_LABELS[p]}
            description={p === "creator" ? "Available in Phase 5" : undefined}
            checked={product === p}
            disabled={p === "creator"}
            onChange={() => {
              setProduct(p);
              setSourceId("");
            }}
          />
        ))}
      </fieldset>

      <Field
        label="Data source"
        required
        hint={
          options.length === 0 ? (
            <>
              No active sources for this product.{" "}
              <Link href="/admin/data-sources/new" className="font-medium text-brand-green underline-offset-2 hover:underline">
                Register one first
              </Link>
              .
            </>
          ) : undefined
        }
      >
        <Select value={sourceId} onChange={(e) => setSourceId(e.target.value)}>
          <option value="">Choose a registered source…</option>
          {options.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </Select>
      </Field>

      {error && <Notice tone="error" title={error} />}
      <Button type="submit" disabled={!sourceId} busy={busy}>
        Start import
      </Button>
    </form>
  );
}
