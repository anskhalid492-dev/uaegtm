import { AccessDenied } from "@/components/admin/access-denied";
import {
  MatchCard,
  type CardLabels,
} from "@/components/admin/datamgmt/match-card";
import { EmptyState, Notice, PageHeader } from "@/components/ui";
import { getAdminAccess } from "@/lib/admin/guard";
import { GroupCard } from "@/components/admin/datamgmt/group-card";
import {
  DECISION_LABEL,
  GROUP_DECISION_LABEL,
  GROUP_SIGNAL_LABEL,
  KIND_LABEL,
  listCandidates,
  listGroups,
  signalLabel,
  type Side,
} from "@/lib/identity/review";
import { importEnv } from "@/lib/imports/env";
import { emirateName } from "@/lib/imports/transform";
import { listPlaces } from "@/lib/reference/geography";
import { sourceKey } from "@/lib/sources/key";
import { listNodes, nodePaths } from "@/lib/reference/taxonomy";

export const dynamic = "force-dynamic";

export default async function DuplicatesPage({
  searchParams,
}: PageProps<"/admin/duplicates">) {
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
  const status = sp.status === "decided" ? "decided" : "open";
  const view = sp.view === "pairs" ? "pairs" : "groups";
  const kind =
    typeof sp.kind === "string" && sp.kind in KIND_LABEL ? sp.kind : undefined;
  const env = await importEnv();
  const header = (
    <PageHeader
      title="Duplicates & branches"
      description="Groups of businesses that share a name, website domain or contact point (usually one chain), and pairs with a strong signal (the same place, or one identifier on businesses with different names). A shared value is a signal, not proof: nothing is merged until a person decides, and every decision can be undone. Contact values are never shown here."
    />
  );
  if (!env.identity)
    return (
      <>
        {header}
        <Notice tone="info">
          The identity database exists on staging and previews only until Phase
          3 reaches production.
        </Notice>
      </>
    );
  const [candidates, groups, places, nodes, sources] = await Promise.all([
    view === "pairs"
      ? listCandidates(env.identity, env.intakeFor("local"), {
          status,
          kind,
          limit: 200,
        })
      : Promise.resolve([]),
    view === "groups"
      ? listGroups(env.identity, env.intakeFor("local"), { status, limit: 50 })
      : Promise.resolve([]),
    listPlaces(env.core),
    listNodes(env.core),
    env.core
      .prepare("SELECT id, name FROM data_sources")
      .all<{ id: string; name: string }>(),
  ]);
  const placeName = new Map(places.map((p) => [p.id, p.nameEn]));
  const paths = nodePaths(nodes);
  const sourceName = new Map(
    sources.results.flatMap(
      (s) =>
        [
          [s.id, s.name],
          [sourceKey(s.id), s.name],
        ] as [string, string][],
    ),
  );
  const side = (s: Side | null) =>
    s
      ? {
          place: s.placeId ? (placeName.get(s.placeId) ?? null) : null,
          emirate: s.emirate ? emirateName(s.emirate) : null,
          category: s.primaryCategory
            ? (paths.get(s.primaryCategory) ?? null)
            : null,
          source: sourceName.get(s.source) ?? "Unknown source",
        }
      : null;

  return (
    <>
      {header}
      <form
        className="ui-filters mb-4 flex flex-wrap items-end gap-3 text-sm"
        method="get"
      >
        <label>
          <span className="mb-1 block text-xs text-muted">Show</span>
          <select
            name="view"
            defaultValue={view}
            className="h-9 rounded border border-line-strong bg-white px-2"
          >
            <option value="groups">Groups</option>
            <option value="pairs">Pairs</option>
          </select>
        </label>
        <label>
          <span className="mb-1 block text-xs text-muted">Status</span>
          <select
            name="status"
            defaultValue={status}
            className="h-9 rounded border border-line-strong bg-white px-2"
          >
            <option value="open">To review</option>
            <option value="decided">Decided</option>
          </select>
        </label>
        {view === "pairs" && (
          <label>
            <span className="mb-1 block text-xs text-muted">Kind</span>
            <select
              name="kind"
              defaultValue={kind ?? ""}
              className="h-9 rounded border border-line-strong bg-white px-2"
            >
              <option value="">All kinds</option>
              {Object.entries(KIND_LABEL).map(([k, l]) => (
                <option key={k} value={k}>
                  {l}
                </option>
              ))}
            </select>
          </label>
        )}
        <button
          type="submit"
          className="h-9 rounded border border-line-strong px-3"
        >
          Apply
        </button>
      </form>
      {view === "groups" ? (
        groups.length === 0 ? (
          <EmptyState
            title={
              status === "open"
                ? "No groups to review"
                : "No group decisions yet"
            }
            body={
              status === "open"
                ? "Groups appear here when the Normalise step finds businesses sharing a name, website domain or contact point."
                : "Group decisions appear here, with who made them and why."
            }
          />
        ) : (
          <ul className="space-y-3">
            {groups.map((g) => (
              <GroupCard
                key={g.id}
                g={g}
                signal={GROUP_SIGNAL_LABEL[g.signal] ?? g.signal}
                decision={g.decision ? GROUP_DECISION_LABEL[g.decision] : null}
                labels={Object.fromEntries(
                  g.shown.map((m) => [m.ref, side(m)!]),
                )}
              />
            ))}
          </ul>
        )
      ) : candidates.length === 0 ? (
        <EmptyState
          title={status === "open" ? "Nothing to review" : "No decisions yet"}
          body={
            status === "open"
              ? "New pairs appear here when the Normalise step finds shared signals."
              : "Decisions you make on pairs appear here, with who made them and why."
          }
        />
      ) : (
        <ul className="space-y-3">
          {candidates.map((c) => {
            const labels: CardLabels = {
              kind: KIND_LABEL[c.kind] ?? c.kind,
              signals: c.signals.map(signalLabel),
              decision: c.decision ? DECISION_LABEL[c.decision] : null,
              a: side(c.a),
              b: side(c.b),
            };
            return <MatchCard key={c.id} c={c} labels={labels} />;
          })}
        </ul>
      )}
    </>
  );
}
