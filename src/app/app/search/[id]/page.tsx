import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState, Notice, PageHeader, Panel } from "@/components/ui";
import { Facts, OnFileList } from "@/components/b2b/profile-parts";
import { loadBusiness } from "@/lib/b2b/business-load";
import type { StoredHours } from "@/lib/normalize/compact";
import { ProfileLists } from "@/components/lists/profile-lists";
import { requireActiveWorkspacePage } from "@/lib/workspaces/server";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Business · UAEGTM" };

const DAYS = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];

export default async function BusinessPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { core, context, actor } = await requireActiveWorkspacePage();
  const r = await loadBusiness(id, {
    userId: actor.userId,
    workspaceId: context.workspace.id,
  });
  if (r.state === "not_found")
    return (
      <EmptyState
        title="This business isn't available"
        body="It may have been removed, or it isn't published."
        action={
          <Link href="/app/search" className="text-primary hover:underline">
            Back to search
          </Link>
        }
      />
    );
  if (r.state !== "ok")
    return (
      <Notice
        tone="warn"
        title={
          r.state === "rate_limited"
            ? "Slow down a little"
            : "Temporarily unavailable"
        }
      >
        {r.state === "rate_limited"
          ? "You've opened many profiles in a short time. Wait a few seconds and reload."
          : "We couldn't load this business right now. Reload in a moment."}
      </Notice>
    );
  const b = r.value;
  // Names of places and categories come from the core database (never hardcoded).
  const ids = JSON.stringify([...b.categories, b.placeId].filter(Boolean));
  const [names, emirate] = await Promise.all([
    core
      .prepare(
        "SELECT id, name_en FROM taxonomy_nodes WHERE id IN (SELECT value FROM json_each(?1)) UNION ALL SELECT id, name_en FROM geo_places WHERE id IN (SELECT value FROM json_each(?1))",
      )
      .bind(ids)
      .all<{ id: string; name_en: string }>(),
    b.emirateCode
      ? core
          .prepare("SELECT name_en FROM emirates WHERE code = ?")
          .bind(b.emirateCode)
          .first<{ name_en: string }>()
      : null,
  ]);
  const name = new Map(names.results.map((n) => [n.id, n.name_en]));
  const hours = (b.hours as StoredHours[] | null) ?? [];
  const on = (f: string) => b.flags.includes(f as never);
  return (
    <div className="space-y-6">
      <p className="text-sm">
        <Link href="/app/search" className="text-primary hover:underline">
          ← Local businesses
        </Link>
      </p>
      <PageHeader
        title={b.name}
        description={
          [
            b.categories.map((c) => name.get(c) ?? c).join(", "),
            [b.placeId ? name.get(b.placeId) : null, emirate?.name_en]
              .filter(Boolean)
              .join(", "),
          ]
            .filter(Boolean)
            .join(" · ") || undefined
        }
      />
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Panel title="Business">
            {b.description && (
              <p className="mb-4 max-w-prose text-sm">{b.description}</p>
            )}
            <Facts
              rows={[
                [
                  "Status",
                  b.businessStatus === "operational"
                    ? "Open"
                    : b.businessStatus === "temporarily_closed"
                      ? "Temporarily closed"
                      : b.businessStatus === "permanently_closed"
                        ? "Permanently closed"
                        : null,
                ],
                ["Address", b.address],
                [
                  "Website",
                  b.website ? (
                    <a
                      key="w"
                      href={b.website}
                      target="_blank"
                      rel="noopener noreferrer nofollow"
                      className="text-primary hover:underline"
                    >
                      {b.website.replace(/^https?:\/\/(www\.)?/, "")}
                    </a>
                  ) : null,
                ],
              ]}
            />
          </Panel>
          {hours.length > 0 && (
            <Panel title="Opening hours">
              <ul className="divide-y divide-line text-sm">
                {hours.map((h, i) => (
                  <li key={i} className="flex justify-between gap-4 py-1.5">
                    <span>{DAYS[h.weekday - 1] ?? ""}</span>
                    <span className="tabular-nums text-muted">
                      {h.closed
                        ? "Closed"
                        : h.is24h
                          ? "Open 24 hours"
                          : `${h.opens ?? "?"}–${h.closes ?? "?"}`}
                    </span>
                  </li>
                ))}
              </ul>
            </Panel>
          )}
        </div>
        <div className="space-y-6">
          <ProfileLists
            core={core}
            actor={actor}
            workspaceId={context.workspace.id}
            refId={`local:${b.id}`}
            kind="businesses"
          />
          <Panel
            title="Contact details"
            description="Locked. Revealing them isn't available yet."
          >
            <OnFileList
              items={[
                ["Email", on("email")],
                ["Phone", on("phone")],
                ["WhatsApp", on("whatsapp")],
                ["Instagram", on("instagram")],
                ["Facebook", on("facebook")],
              ]}
            />
          </Panel>
        </div>
      </div>
    </div>
  );
}
