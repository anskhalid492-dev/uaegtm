import Link from "next/link";

/** Newest / Older links that keep the current filters. */
export function BillingPager({ path, params, before, next }: { path: string; params: Record<string, string>; before?: string; next: string | null }) {
  if (!before && !next) return null;
  const qs = (extra: Record<string, string>) => {
    const p = new URLSearchParams(Object.entries({ ...params, ...extra }).filter(([, v]) => v) as [string, string][]);
    return p.size ? `${path}?${p}` : path;
  };
  return (
    <nav aria-label="Pages" className="mt-4 flex gap-4 text-sm">
      {before && <Link href={qs({})} className="text-muted hover:text-ink">Newest</Link>}
      {next && <Link href={qs({ before: next })} className="text-muted hover:text-ink">Older</Link>}
    </nav>
  );
}
