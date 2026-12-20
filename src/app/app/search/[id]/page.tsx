import { Clock3, Globe, History, Info, Mail, MapPin, NotebookPen, Phone, ShieldCheck, Star, Store, Tags } from "lucide-react";
import type { Metadata } from "next";
import { FeatureState } from "@/components/app/feature-state";
import { ContactPanelFields, loadContactState } from "@/components/b2b/contact-panel";
import { OnFileList } from "@/components/b2b/profile-parts";
import { ProfileLists } from "@/components/lists/profile-lists";
import { ContactNotes } from "@/components/people/contact-notes";
import { ProfileActions } from "@/components/people/profile-actions";
import { RelativeTime } from "@/components/people/relative-time";
import { ActivityList, ProfileHeader, Row } from "@/components/profile/parts";
import { Handles, type HandleKey } from "@/components/search/handles";
import { SettingsPanel as Section } from "@/components/settings/kit";
import { Breadcrumbs, Icon } from "@/components/ui";
import { loadBusiness } from "@/lib/b2b/business-load";
import { getLead, leadsForRefs } from "@/lib/leads/service";
import { recordActivity } from "@/lib/lists/record-activity";
import { listContext } from "@/lib/lists/service";
import type { StoredHours } from "@/lib/normalize/compact";
import { requireActiveWorkspacePage } from "@/lib/workspaces/server";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Business · UAEGTM" };

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const SOCIAL: HandleKey[] = ["whatsapp", "instagram", "facebook", "tiktok", "linkedin", "x", "youtube", "snapchat", "pinterest", "telegram"];

// A published local business, in the People profile layout (founder, 2026-12-20). Every value comes
// from the search service (published, visible, privacy checked). Email and phone are masked on the
// server until this workspace reveals them (same credits, quote and checks as People and Companies).
// Rating and review count are shown as the listing source published them (C-09 cleared 2026-12-20).
export default async function BusinessPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { core, context, actor } = await requireActiveWorkspacePage();
  const ws = context.workspace.id;
  const r = await loadBusiness(id, { userId: actor.userId, workspaceId: ws });
  if (r.state !== "ok") return <FeatureState kind={r.state} what="business" back={{ href: "/app/search", label: "Back to Local businesses" }} />;
  const b = r.value;
  const ref = `local:${b.id}`;
  // Names of places and categories come from the core database (never hardcoded).
  const ids = JSON.stringify([...b.categories, b.placeId].filter(Boolean));
  const [names, emirate, lists, contact, leads] = await Promise.all([
    core
      .prepare("SELECT id, name_en FROM taxonomy_nodes WHERE id IN (SELECT value FROM json_each(?1)) UNION ALL SELECT id, name_en FROM geo_places WHERE id IN (SELECT value FROM json_each(?1))")
      .bind(ids)
      .all<{ id: string; name_en: string }>(),
    b.emirateCode ? core.prepare("SELECT name_en FROM emirates WHERE code = ?").bind(b.emirateCode).first<{ name_en: string }>() : null,
    listContext(core, actor, ws, ref),
    loadContactState(core, ws, ref),
    leadsForRefs(core, actor, ws, [ref]),
  ]);
  const lead = leads.get(ref) ?? null;
  const [detail, activity] = await Promise.all([lead ? getLead(core, actor, ws, lead.id) : Promise.resolve(null), recordActivity(core, actor, ws, ref, lead?.id ?? null)]);
  const name = new Map(names.results.map((n) => [n.id, n.name_en]));
  const hours = (b.hours as StoredHours[] | null) ?? [];
  const on = (f: string) => b.flags.includes(f as never);
  const status = b.businessStatus === "operational" ? "Open" : b.businessStatus === "temporarily_closed" ? "Temporarily closed" : b.businessStatus === "permanently_closed" ? "Permanently closed" : null;
  const place = [b.placeId ? name.get(b.placeId) : null, emirate?.name_en].filter(Boolean).join(", ");
  const category = b.primaryNodeId ? (name.get(b.primaryNodeId) ?? null) : null;
  const categories = b.categories.map((c) => name.get(c)).filter((x): x is string => !!x);
  const socials = SOCIAL.filter((k) => on(k));
  const site = b.website ? { href: /^https?:\/\//i.test(b.website) ? b.website : `https://${b.website}`, label: b.website.replace(/^https?:\/\/(www\.)?/i, "").replace(/\/$/, "") } : null;
  const rating =
    b.rating !== null ? (
      <span className="inline-flex items-center gap-1">
        <Icon icon={Star} className="h-4 w-4 fill-[#f5b301] text-[#f5b301]" />
        {b.rating.toFixed(1)}
        {b.reviews !== null && <span className="font-normal text-muted">({b.reviews.toLocaleString("en-US")} reviews)</span>}
      </span>
    ) : b.reviews !== null ? (
      `${b.reviews.toLocaleString("en-US")} reviews`
    ) : null;

  return (
    <div className="mx-auto max-w-[1320px] space-y-5">
      <Breadcrumbs collapse="parent" items={[{ label: "Local businesses", href: "/app/search" }, { label: b.name }]} />

      <ProfileHeader
        name={b.name}
        badge={
          status ? (
            <span className={`rounded-full px-2.5 py-0.5 text-[12.5px] font-semibold tracking-normal ${status === "Open" ? "bg-[#e3f1e8] text-[#0b5d2e]" : "bg-[#f1f3f2] text-[#3c4440]"}`}>{status}</span>
          ) : undefined
        }
        subtitle={category ?? undefined}
        facts={[
          ...(place ? [{ icon: MapPin, node: place }] : []),
          ...(site
            ? [
                {
                  icon: Globe,
                  node: (
                    <a href={site.href} target="_blank" rel="noopener noreferrer nofollow" className="font-semibold text-forest hover:underline">
                      {site.label}
                    </a>
                  ),
                },
              ]
            : []),
          ...(rating ? [{ icon: Star, node: rating }] : []),
        ]}
        actions={<ProfileActions workspaceId={ws} refId={ref} saved={lists.saved} options={lists.options} companyHref={null} tracked={!!lead} inAList={lists.inLists.length > 0 || lists.saved} />}
      />

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(300px,380px)]">
        <div className="min-w-0 space-y-5">
          <Section icon={ShieldCheck} title="Contact details" description="Reveal the business's email and phone with your workspace's credits. You see the exact cost first; nothing is charged until you confirm.">
            <ContactPanelFields
              core={core}
              workspaceId={ws}
              refId={ref}
              state={contact}
              labels={{ email: "Email", phone: "Phone" }}
              fallback={
                <OnFileList
                  items={[
                    ["Email", on("email"), Mail],
                    ["Phone", on("phone"), Phone],
                  ]}
                />
              }
            />
            {socials.length > 0 && (
              <div className="mt-3 flex items-center gap-3 border-t border-[#edf0ee] pt-3 text-sm">
                <span className="text-muted">Also on file</span>
                <Handles items={socials} />
              </div>
            )}
          </Section>

          <Section icon={Store} title="About the business" description="As published by the listing source. Nothing here is written by AI.">
            {b.description && <p className="mb-3 max-w-prose text-sm">{b.description}</p>}
            <dl>
              {category && (
                <Row icon={Tags} label="Category">
                  {category}
                </Row>
              )}
              {categories.length > 1 && (
                <Row icon={Tags} label="Also listed as">
                  {categories.filter((c) => c !== category).join(", ")}
                </Row>
              )}
              {b.address && (
                <Row icon={MapPin} label="Address">
                  {b.address}
                </Row>
              )}
              {site && (
                <Row icon={Globe} label="Website">
                  <a href={site.href} target="_blank" rel="noopener noreferrer nofollow" className="text-forest hover:underline">
                    {site.label}
                  </a>
                </Row>
              )}
              {rating && (
                <Row icon={Star} label="Rating">
                  {rating}
                </Row>
              )}
            </dl>
          </Section>

          {hours.length > 0 && (
            <Section icon={Clock3} title="Opening hours" description="As published by the source.">
              <ul className="divide-y divide-[#edf0ee] text-sm">
                {hours.map((h, i) => (
                  <li key={i} className="flex justify-between gap-4 py-2">
                    <span>{DAYS[h.weekday - 1] ?? ""}</span>
                    <span className="tabular-nums text-muted">{h.closed ? "Closed" : h.is24h ? "Open 24 hours" : `${h.opens ?? "?"}–${h.closes ?? "?"}`}</span>
                  </li>
                ))}
              </ul>
            </Section>
          )}
        </div>

        <aside className="min-w-0 space-y-5" aria-label="About this business">
          <Section icon={Info} title="Key information">
            <dl>
              {category && (
                <Row icon={Tags} label="Category">
                  {category}
                </Row>
              )}
              {place && (
                <Row icon={MapPin} label="Location">
                  {place}
                </Row>
              )}
              {status && (
                <Row icon={Clock3} label="Status">
                  {status}
                </Row>
              )}
              {rating && (
                <Row icon={Star} label="Rating">
                  {rating}
                </Row>
              )}
            </dl>
          </Section>

          <ProfileLists workspaceId={ws} refId={ref} kind="businesses" inLists={lists.inLists} options={lists.options} />

          <Section icon={History} title="Recent activity" description="What your workspace did with this business.">
            <ActivityList items={activity} Time={RelativeTime} />
          </Section>

          <Section icon={NotebookPen} title="Notes" description="Internal to your workspace.">
            <ContactNotes workspaceId={ws} refId={ref} leadId={lead?.id ?? null} notes={detail && detail.ok ? detail.notes : []} inAList={lists.inLists.length > 0 || lists.saved} />
          </Section>
        </aside>
      </div>
    </div>
  );
}
