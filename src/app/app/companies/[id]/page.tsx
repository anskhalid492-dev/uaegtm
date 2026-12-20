import { Building2, CalendarDays, Globe, History, Info, Landmark, Mail, MapPin, NotebookPen, Phone, ShieldCheck, Tags, UsersRound } from "lucide-react";
import type { Metadata } from "next";
import { FeatureState } from "@/components/app/feature-state";
import { ContactPanelFields, loadContactState } from "@/components/b2b/contact-panel";
import { capital, OnFileList, PeopleList, placeLabel } from "@/components/b2b/profile-parts";
import { ProfileLists } from "@/components/lists/profile-lists";
import { ContactNotes } from "@/components/people/contact-notes";
import { ProfileActions } from "@/components/people/profile-actions";
import { RelativeTime } from "@/components/people/relative-time";
import { TagTabs } from "@/components/people/tag-tabs";
import { ActivityList, ProfileHeader, Row } from "@/components/profile/parts";
import { FlagLabel } from "@/components/search/cells";
import { SettingsPanel as Section } from "@/components/settings/kit";
import { Breadcrumbs } from "@/components/ui";
import { loadProfile } from "@/lib/b2b/profile-load";
import { getLead, leadsForRefs } from "@/lib/leads/service";
import { recordActivity } from "@/lib/lists/record-activity";
import { listContext } from "@/lib/lists/service";
import { requireActiveWorkspacePage } from "@/lib/workspaces/server";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Company · UAEGTM" };

const external = (url: string, label: string) => (
  <a href={url} target="_blank" rel="noopener noreferrer nofollow" className="text-brand-green underline-offset-2 hover:underline">
    {label}
  </a>
);

// A published company, in the People profile layout (founder, 2026-12-20). Same rules as the person
// page: published records only, privacy checked, contact values masked on the server until this
// workspace unlocks them. Nothing here is generated.
export default async function CompanyPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { core, context, actor } = await requireActiveWorkspacePage();
  const ws = context.workspace.id;
  const r = await loadProfile("company", id, { userId: actor.userId, workspaceId: ws });
  if (r.state !== "ok") return <FeatureState kind={r.state} what="company" back={{ href: "/app/companies", label: "Back to Companies" }} />;
  const c = r.value;
  const ref = `b2b:${c.id}`;
  const [emirateRows, lists, contact, leads] = await Promise.all([
    core.prepare("SELECT code, name_en FROM emirates").all<{ code: string; name_en: string }>(),
    listContext(core, actor, ws, ref),
    loadContactState(core, ws, ref),
    leadsForRefs(core, actor, ws, [ref]),
  ]);
  const lead = leads.get(ref) ?? null;
  const [detail, activity] = await Promise.all([lead ? getLead(core, actor, ws, lead.id) : Promise.resolve(null), recordActivity(core, actor, ws, ref, lead?.id ?? null)]);
  const emirates = new Map(emirateRows.results.map((e) => [e.code, e.name_en]));
  const hq = placeLabel([c.hq.city, c.hq.emirate ? emirates.get(c.hq.emirate) : null, c.hq.country]);
  const hqFlag = c.hq.emirate ? "AE" : c.hq.country;
  const industry = c.industry ? capital(c.industry) : null;
  const size = c.employees !== null ? `${c.employees.toLocaleString("en-US")} employees` : c.sizeBand ? `${c.sizeBand} employees` : null;

  return (
    <div className="mx-auto max-w-[1320px] space-y-5">
      <Breadcrumbs collapse="parent" items={[{ label: "Companies", href: "/app/companies" }, { label: c.name }]} />

      <ProfileHeader
        dark
        name={c.name}
        subtitle={c.domain ? (c.website ? external(c.website, c.domain) : c.domain) : undefined}
        facts={[...(hq ? [{ icon: MapPin, node: <FlagLabel label={hq} code={hqFlag} /> }] : []), ...(industry ? [{ icon: Building2, node: industry }] : []), ...(size ? [{ icon: UsersRound, node: size }] : [])]}
        actions={<ProfileActions workspaceId={ws} refId={ref} saved={lists.saved} options={lists.options} companyHref={null} tracked={!!lead} inAList={lists.inLists.length > 0 || lists.saved} />}
      />

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(300px,380px)]">
        <div className="min-w-0 space-y-5">
          <Section icon={ShieldCheck} title="Contact details" description="Reveal contact details with your workspace's credits. You see the exact cost first; nothing is charged until you confirm.">
            <ContactPanelFields
              core={core}
              workspaceId={ws}
              refId={ref}
              state={contact}
              labels={{ email: "General email (e.g. info@)", phone: "Main phone (switchboard)" }}
              fallback={
                <OnFileList
                  items={[
                    ["Main phone (switchboard)", c.onFile.companyPhone, Phone],
                    ["General email (e.g. info@)", c.onFile.genericEmail, Mail],
                  ]}
                />
              }
            />
          </Section>

          <Section icon={Building2} title={`About ${c.name}`} description="Company details from our data, as the source reported them. Nothing here is written by AI.">
            {c.description && <p className="mb-3 max-w-prose text-sm">{c.description}</p>}
            <dl>
              {c.altName && (
                <Row icon={Info} label="Also known as">
                  {c.altName}
                </Row>
              )}
              {industry && (
                <Row icon={Tags} label="Industry">
                  {industry}
                </Row>
              )}
              {size && (
                <Row icon={UsersRound} label="Size">
                  {size}
                </Row>
              )}
              {c.annualRevenue !== null && (
                <Row icon={Landmark} label="Annual revenue">
                  {c.annualRevenue.toLocaleString("en-US")} <span className="font-normal text-muted">(as reported; currency not stated)</span>
                </Row>
              )}
              {c.foundedYear && (
                <Row icon={CalendarDays} label="Founded">
                  {c.foundedYear}
                </Row>
              )}
              {c.companyType && (
                <Row icon={Info} label="Type">
                  {c.companyType}
                </Row>
              )}
              {c.hq.address && (
                <Row icon={MapPin} label="Address">
                  {c.hq.address}
                </Row>
              )}
            </dl>
            {(c.linkedinUrl || c.socials.length > 0) && (
              <p className="mt-3 flex flex-wrap gap-3 border-t border-[#edf0ee] pt-3 text-sm">
                {c.linkedinUrl && external(c.linkedinUrl, "LinkedIn")}
                {c.socials.map((s) => (
                  <span key={s.url}>{external(s.url, capital(s.network))}</span>
                ))}
              </p>
            )}
          </Section>

          {(c.technologies.length > 0 || c.keywords.length > 0) && (
            <Section icon={Tags} title="Technologies and keywords" description="As the source listed them.">
              <TagTabs technologies={c.technologies} keywords={c.keywords} />
            </Section>
          )}

          <Section icon={UsersRound} title={`People at ${c.name} (${c.peopleTotal.toLocaleString("en-US")})`}>
            <PeopleList people={c.people} total={c.peopleTotal} empty="No published people at this company yet." searchHref={c.peopleTotal > 0 ? `/app/people?company=${c.id}` : undefined} />
          </Section>
        </div>

        <aside className="min-w-0 space-y-5" aria-label="About this company">
          <Section icon={Info} title="Key information">
            <dl>
              {c.website && (
                <Row icon={Globe} label="Website">
                  {external(c.website, c.domain ?? "Website")}
                </Row>
              )}
              {hq && (
                <Row icon={MapPin} label="Headquarters">
                  <FlagLabel label={hq} code={hqFlag} />
                </Row>
              )}
              {industry && (
                <Row icon={Tags} label="Industry">
                  {industry}
                </Row>
              )}
              <Row icon={UsersRound} label="In UAEGTM">
                {c.peopleTotal.toLocaleString("en-US")} {c.peopleTotal === 1 ? "person" : "people"}
              </Row>
            </dl>
          </Section>

          <ProfileLists workspaceId={ws} refId={ref} kind="companies" inLists={lists.inLists} options={lists.options} />

          <Section icon={History} title="Recent activity" description="What your workspace did with this company.">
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
