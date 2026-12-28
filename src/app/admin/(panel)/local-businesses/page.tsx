import Link from "next/link";
import { AccessDenied } from "@/components/admin/access-denied";
import { buttonClass, EmptyState, PageHeader, StatusBadge } from "@/components/ui";
import { getAdminAccess } from "@/lib/admin/guard";
import { formatUaeTime } from "@/lib/format";
import { importEnv } from "@/lib/imports/env";
import { EMIRATE_CODES } from "@/lib/reference/geography";
import { emirateName } from "@/lib/imports/transform";
import { listPlaces } from "@/lib/reference/geography";
import { listNodes, nodePaths } from "@/lib/reference/taxonomy";
import { sourceKey } from "@/lib/sources/key";
import { listLocations } from "@/lib/normalize/records";

export const dynamic = "force-dynamic";
const STATUS_TONE = {
  draft: "neutral",
  published: "ok",
  withdrawn: "warn",
} as const;

export default async function LocalBusinessesPage({
  searchParams,
}: PageProps<"/admin/local-businesses">) {
  const access = await getAdminAccess();
  if (!access.ok)
    return (
      <AccessDenied
        reason={access.reason}
        email={access.email}
        missing={access.missing}
      />
    );
  const sp = await searchParams;
  const one = (v: unknown) => (typeof v === "string" && v ? v : undefined);
  const env = await importEnv();
  const local = env.intakeFor("local");
  const f = {
    sourceId: one(sp.source),
    status: one(sp.status),
    emirate: one(sp.emirate),
    q: one(sp.q),
    after: one(sp.after),
  };
  const [{ rows, next }, sources, places, nodes] = await Promise.all([
    listLocations(local, f),
    env.core
      .prepare(
        "SELECT id, name, data_kind FROM data_sources WHERE product = 'local' ORDER BY name COLLATE NOCASE",
      )
      .all<{ id: string; name: string; data_kind: string }>(),
    listPlaces(env.core),
    listNodes(env.core),
  ]);
  const placeName = new Map(places.map((p) => [p.id, p.nameEn]));
  const paths = nodePaths(nodes);
  // Rows store the compact source key (sources/key.ts); both forms resolve to the name.
  const sourceName = new Map(
    sources.results.flatMap((s) => {
      const n = `${s.name}${s.data_kind === "synthetic" ? " (synthetic)" : ""}`;
      return [
        [s.id, n],
        [sourceKey(s.id), n],
      ] as [string, string][];
    }),
  );
  const nextHref = next
    ? `?${new URLSearchParams({ ...Object.fromEntries(Object.entries(f).filter(([, v]) => v) as [string, string][]), after: next })}`
    : null;

  return (
    <>
      <PageHeader
        title="Local businesses"
        description="Normalised Local Business records. Drafts are never searchable; publishing is a later, explicit step. Contact values aren't shown: open a record for its contact types and field history."
      />
      <form
        className="ui-filters mb-4 flex flex-wrap items-end gap-3 text-sm"
        method="get"
      >
        <label>
          <span className="mb-1 block text-xs text-muted">Name contains</span>
          <input
            name="q"
            defaultValue={f.q ?? ""}
            className="h-9 rounded border border-line-strong bg-white px-2"
          />
        </label>
        <label>
          <span className="mb-1 block text-xs text-muted">Status</span>
          <select
            name="status"
            defaultValue={f.status ?? ""}
            className="h-9 rounded border border-line-strong bg-white px-2"
          >
            <option value="">All</option>
            <option value="draft">Draft</option>
            <option value="published">Published</option>
            <option value="withdrawn">Withdrawn</option>
            <option value="duplicate">Marked duplicate</option>
          </select>
        </label>
        <label>
          <span className="mb-1 block text-xs text-muted">Emirate</span>
          <select
            name="emirate"
            defaultValue={f.emirate ?? ""}
            className="h-9 rounded border border-line-strong bg-white px-2"
          >
            <option value="">All emirates</option>
            {EMIRATE_CODES.map((c) => (
              <option key={c} value={c}>
                {emirateName(c)}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className="mb-1 block text-xs text-muted">Dataset</span>
          <select
            name="source"
            defaultValue={f.sourceId ?? ""}
            className="h-9 rounded border border-line-strong bg-white px-2"
          >
            <option value="">All datasets</option>
            {sources.results.map((s) => (
              <option key={s.id} value={s.id}>
                {sourceName.get(s.id)}
              </option>
            ))}
          </select>
        </label>
        <button
          type="submit"
          className={buttonClass({ variant: "secondary" })}
        >
          Apply
        </button>
      </form>
      {rows.length === 0 ? (
        <div className="ui-table-wrap">
          <EmptyState
            title="No records"
            body="Normalise an import from Data profiling to see records here."
          />
        </div>
      ) : (
        <div className="ui-table-wrap overflow-x-auto rounded border border-line">
          <table className="w-full text-left text-sm">
            <thead className="sticky top-0 bg-surface text-xs text-muted">
              <tr>
                <th className="px-3 py-2 font-medium">Name</th>
                <th className="px-3 py-2 font-medium">Place</th>
                <th className="px-3 py-2 font-medium">Category</th>
                <th className="px-3 py-2 font-medium">Status</th>
                <th className="px-3 py-2 font-medium">Dataset</th>
                <th className="px-3 py-2 font-medium">Updated</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-t border-line">
                  <td className="px-3 py-2">
                    <Link
                      href={`/admin/local-businesses/${r.id}`}
                      className="font-medium hover:underline"
                    >
                      {r.name}
                    </Link>
                  </td>
                  <td className="px-3 py-2">
                    {[
                      r.place_id ? placeName.get(r.place_id) : "Not mapped",
                      r.emirate_code ? emirateName(r.emirate_code) : null,
                    ]
                      .filter(Boolean)
                      .join(", ")}
                  </td>
                  <td className="px-3 py-2">
                    {r.primary_node ? (
                      (paths.get(r.primary_node) ?? r.primary_node)
                    ) : (
                      <span className="text-muted">None</span>
                    )}
                  </td>
                  <td className="px-3 py-2">
                    {r.duplicate_of ? (
                      <StatusBadge tone="warn">Duplicate</StatusBadge>
                    ) : (
                      <StatusBadge
                        tone={
                          STATUS_TONE[
                            r.publish_status as keyof typeof STATUS_TONE
                          ] ?? "neutral"
                        }
                      >
                        {r.publish_status[0].toUpperCase() +
                          r.publish_status.slice(1)}
                      </StatusBadge>
                    )}
                  </td>
                  <td className="px-3 py-2 text-muted">
                    {sourceName.get(r.origin_source_id) ?? "Unknown"}
                  </td>
                  <td className="px-3 py-2 text-muted">
                    {formatUaeTime(r.updated_at)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {nextHref && (
        <p className="mt-3 text-sm">
          <a href={nextHref} className={buttonClass({ variant: "secondary", size: "sm" })}>
            Next page
          </a>
        </p>
      )}
    </>
  );
}
