import { BriefcaseBusiness, Building2, Clock3, ContactRound, ExternalLink, Globe, History, IdCard, Info, Layers, Mail, MapPin, NotebookPen, Phone, PhoneCall, ShieldCheck, Tags, UsersRound } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { FeatureState } from "@/components/app/feature-state";
import { SkylineScene } from "@/components/app/skyline-art";
import { ContactPanelFields, loadContactState } from "@/components/b2b/contact-panel";
import { capital, DerivedValue, functionLabel, OnFileList, PeopleList, placeLabel, seenDate, seniorityLabel } from "@/components/b2b/profile-parts";
import { TagTabs } from "@/components/people/tag-tabs";
import { ContactNotes } from "@/components/people/contact-notes";
import { ProfileActions } from "@/components/people/profile-actions";
import { ProfileLists } from "@/components/lists/profile-lists";
import { FlagLabel, initialOf } from "@/components/search/cells";
import { SettingsPanel as Section } from "@/components/settings/kit";
import { Breadcrumbs, Icon } from "@/components/ui";
import { loadProfile } from "@/lib/b2b/profile-load";
import type { CompanyProfile } from "@/lib/b2b/profiles";
import { getLead, leadsForRefs } from "@/lib/leads/service";
import { recordActivity } from "@/lib/lists/record-activity";
import { listContext } from "@/lib/lists/service";
import { requireActiveWorkspacePage } from "@/lib/workspaces/server";
import { RelativeTime } from "@/components/people/relative-time";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Contact · UAEGTM" };

/** A label/value row in the compact panels; empty values are left out by the caller. */
function Row({ icon, label, children }: { icon: typeof Info; label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[1.25rem_7.5rem_1fr] items-start gap-x-2.5 py-1.5 text-sm">
      <Icon icon={icon} className="mt-0.5 h-4 w-4 text-[#5a615e]" />
      <dt className="text-muted">{label}</dt>
      <dd className="min-w-0 break-words font-medium text-ink">{children}</dd>
    </div>
  );
}

// A published contact (redesign 2026-12-19). Every value comes from the profile loader (published, not
// withdrawn, privacy checked); contact values arrive masked unless this workspace unlocked them. Nothing
// here is generated: no biography, no invented activity, a "verified" mark only where our own email
// check passed for an email this workspace revealed.
export default async function PersonPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { core, context, actor } = await requireActiveWorkspacePage();
  const ws = context.workspace.id;
  const r = await loadProfile("person", id, { userId: actor.userId, workspaceId: ws });
  if (r.state !== "ok") return <FeatureState kind={r.state} what="person" back={{ href: "/app/people", label: "Back to People" }} />;
  const p = r.value;
  const ref = `b2b:${p.id}`;
  const [emirateRows, lists, contact, leads, company] = await Promise.all([
    core.prepare("SELECT code, name_en FROM emirates").all<{ code: string; name_en: string }>(),
    listContext(core, actor, ws, ref),
    loadContactState(core, ws, ref),
    leadsForRefs(core, actor, ws, [ref]),
    p.company ? loadProfile("company", p.company.id, { userId: actor.userId, workspaceId: ws }) : Promise.resolve(null),
  ]);
  const lead = leads.get(ref) ?? null;
  const [detail, activity] = await Promise.all([lead ? getLead(core, actor, ws, lead.id) : Promise.resolve(null), recordActivity(core, actor, ws, ref, lead?.id ?? null)]);
  const co: CompanyProfile | null = company && company.state === "ok" ? company.value : null;
  const emirates = new Map(emirateRows.results.map((e) => [e.code, e.name_en]));
  const place = placeLabel([p.city, p.emirate ? emirates.get(p.emirate) : null, p.country]);
  const placeFlag = p.emirate ? "AE" : p.country;
  const industry = p.company?.industry ? capital(p.company.industry) : null;
  const emailVerified = contact?.views.some((v) => v.field === "email" && v.state === "unlocked" && v.verification === "valid") ?? false;
  const companyHref = p.company ? `/app/companies/${p.company.id}` : null;
  const hq = p.company ? (p.company.hqEmirate ? { label: emirates.get(p.company.hqEmirate) ?? p.company.hqEmirate, code: "AE" } : p.company.hqCountry ? { label: placeLabel([p.company.hqCountry]), code: p.company.hqCountry } : null) : null;
  const employees = co?.employees ?? null;

  return (
    <div className="mx-auto max-w-[1320px] space-y-5">
      <Breadcrumbs collapse="parent" items={[{ label: "People", href: "/app/people" }, { label: p.name }]} />

      {/* Header: initials (no photos are stored for contacts), name, role, place, actions. */}
      <header className="relative isolate overflow-hidden rounded-2xl border border-mint-line bg-[linear-gradient(100deg,#ffffff_35%,#eef8f2)] p-5 sm:p-6">
        <SkylineScene className="absolute end-0 bottom-0 -z-10 h-28 w-[560px] max-w-[75%] text-[#8fcfaa] opacity-70" />
        <div className="flex flex-wrap items-start gap-5">
          <span aria-hidden className="grid h-20 w-20 shrink-0 place-items-center rounded-2xl bg-forest text-[30px] font-bold text-white shadow-[0_10px_22px_-14px_rgb(11_107_58/0.9)] sm:h-24 sm:w-24">
            {p.name
              .trim()
              .split(/\s+/)
              .slice(0, 2)
              .map((w) => initialOf(w))
              .join("")}
          </span>
          <div className="min-w-0 flex-1">
            <h1 className="flex flex-wrap items-center gap-2 text-[26px] font-bold leading-tight tracking-[-0.02em] sm:text-[30px]">
              {p.name}
              {emailVerified && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#e3f1e8] px-2.5 py-0.5 text-[12.5px] font-semibold tracking-normal text-[#0b5d2e]" title="Our email check passed for the email your workspace revealed">
                  <Icon icon={ShieldCheck} className="h-3.5 w-3.5" />
                  Email verified
                </span>
              )}
            </h1>
            {(p.title || p.company) && (
              <p className="mt-1 text-[15px] text-[#2f3633]">
                {p.title}
                {p.title && p.company && " at "}
                {p.company && (
                  <Link href={companyHref!} className="font-semibold text-forest hover:underline">
                    {p.company.name}
                  </Link>
                )}
              </p>
            )}
            <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-[#3c4340]">
              {place && (
                <span className="inline-flex items-center gap-1.5">
                  <Icon icon={MapPin} className="h-4 w-4 text-muted" />
                  <FlagLabel label={place} code={placeFlag} />
                </span>
              )}
              {industry && (
                <span className="inline-flex items-center gap-1.5">
                  <Icon icon={Building2} className="h-4 w-4 text-muted" />
                  {industry}
                </span>
              )}
            </p>
          </div>
          <ProfileActions workspaceId={ws} refId={ref} saved={lists.saved} options={lists.options} companyHref={companyHref} tracked={!!lead} inAList={lists.inLists.length > 0 || lists.saved} />
        </div>
      </header>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(300px,380px)]">
        <div className="min-w-0 space-y-5">
          <Section icon={ShieldCheck} title="Contact details" description="Reveal contact details with your workspace's credits. You see the exact cost first; nothing is charged until you confirm.">
            <ContactPanelFields
              core={core}
              workspaceId={ws}
              refId={ref}
              state={contact}
              labels={{ email: p.onFile.personalEmail && !p.onFile.workEmail ? "Personal email" : "Work email", phone: "Direct phone" }}
              fallback={
                <OnFileList
                  items={[
                    ["Work email", p.onFile.workEmail, Mail],
                    ["Personal email", p.onFile.personalEmail, Mail],
                    ["Direct phone", p.onFile.directPhone, Phone],
                  ]}
                />
              }
            />
            {(p.onFile.linkedin || p.onFile.companyPhone) && (
              <div className="mt-3">
                <OnFileList
                  items={[
                    ["LinkedIn profile", p.onFile.linkedin, ContactRound],
                    ["Company phone (switchboard)", p.onFile.companyPhone, PhoneCall],
                  ]}
                />
              </div>
            )}
            {p.emailStatusSource && <p className="mt-3 text-xs text-muted">The source reported the email as &ldquo;{p.emailStatusSource}&rdquo;. That is the source&rsquo;s claim, not our check.</p>}
          </Section>

          <Section icon={IdCard} title={`About ${p.name.split(/\s+/)[0]}`} description="Professional details from our data. Nothing here is written by AI.">
            <dl>
              {p.title && (
                <Row icon={BriefcaseBusiness} label="Job title">
                  {p.title}
                </Row>
              )}
              {p.seniority.value && (
                <Row icon={Layers} label="Seniority">
                  <DerivedValue d={p.seniority} label={seniorityLabel(p.seniority.value)} />
                </Row>
              )}
              {p.function.value && (
                <Row icon={UsersRound} label="Job function">
                  <DerivedValue d={p.function} label={functionLabel(p.function.value)} />
                </Row>
              )}
              {p.department && (
                <Row icon={Building2} label="Department">
                  {capital(p.department)}
                </Row>
              )}
              <Row icon={Clock3} label="In this role">
                since {seenDate(p.roleSeenFrom)} <span className="font-normal text-muted">(first seen in our data)</span>
              </Row>
              <Row icon={History} label="Last seen">
                {seenDate(p.lastSeenAt)}
              </Row>
            </dl>
            {p.history.length > 0 && (
              <div className="mt-3 border-t border-[#edf0ee] pt-3">
                <h3 className="text-[13px] font-semibold">Earlier roles</h3>
                <ul className="mt-1 divide-y divide-[#edf0ee] text-sm">
                  {p.history.map((h) => (
                    <li key={h.seenFrom} className="flex flex-wrap justify-between gap-2 py-2">
                      <span>
                        {h.title ?? "Role"}
                        {h.companyName && (
                          <>
                            {" at "}
                            <Link href={`/app/companies/${h.companyId}`} className="text-brand-green hover:underline">
                              {h.companyName}
                            </Link>
                          </>
                        )}
                      </span>
                      <span className="text-muted">
                        {seenDate(h.seenFrom)} – {seenDate(h.seenUntil)}
                      </span>
                    </li>
                  ))}
                </ul>
                <p className="mt-1 text-xs text-muted">Dates are when our data showed each role, not when the person joined or left.</p>
              </div>
            )}
          </Section>

          {p.company && (
            <Section
              icon={Building2}
              title="Company"
              actions={
                <Link href={companyHref!} className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line px-3 text-sm font-semibold text-forest hover:border-mint-line hover:bg-mint">
                  View company
                  <Icon icon={ExternalLink} className="h-3.5 w-3.5" />
                </Link>
              }
            >
              <div className="flex flex-wrap items-center gap-4">
                <span aria-hidden className="grid h-14 w-14 shrink-0 place-items-center rounded-xl bg-ink text-lg font-bold text-white">
                  {p.company.name
                    .trim()
                    .split(/\s+/)
                    .slice(0, 2)
                    .map((w) => initialOf(w))
                    .join("")}
                </span>
                <div className="min-w-0">
                  <Link href={companyHref!} className="text-[17px] font-bold text-ink hover:underline">
                    {p.company.name}
                  </Link>
                  {(co?.website || p.company.domain) && (
                    <p className="text-sm">
                      <a href={co?.website ?? `https://${p.company.domain}`} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex items-center gap-1 text-brand-green hover:underline">
                        <Icon icon={Globe} className="h-3.5 w-3.5" />
                        {p.company.domain ?? co?.website}
                      </a>
                    </p>
                  )}
                </div>
              </div>
              <div className="mt-3 flex flex-wrap gap-2 text-[12.5px]">
                {industry && <span className="rounded-full border border-line px-2.5 py-1">{industry}</span>}
                {hq && (
                  <span className="rounded-full border border-line px-2.5 py-1">
                    <FlagLabel label={hq.label} code={hq.code} />
                  </span>
                )}
                {employees !== null ? <span className="rounded-full border border-line px-2.5 py-1">{employees.toLocaleString("en-US")} employees</span> : p.company.sizeBand ? <span className="rounded-full border border-line px-2.5 py-1">{p.company.sizeBand} employees</span> : null}
              </div>
            </Section>
          )}

          {co && (co.technologies.length > 0 || co.keywords.length > 0) && (
            <Section icon={Tags} title="Technologies and keywords" description={`From ${co.name}'s record, as the source listed them.`}>
              <TagTabs technologies={co.technologies} keywords={co.keywords} />
            </Section>
          )}

          {p.company && (
            <Section icon={UsersRound} title={`Other people at ${p.company.name}`}>
              <PeopleList people={p.colleagues} total={p.colleaguesTotal} empty="No other published people at this company." searchHref={p.colleaguesTotal > 0 ? `/app/people?company=${p.company.id}` : undefined} />
            </Section>
          )}
        </div>

        <aside className="min-w-0 space-y-5" aria-label="About this contact">
          <Section icon={Info} title="Key information">
            <dl>
              {p.title && (
                <Row icon={BriefcaseBusiness} label="Job title">
                  {p.title}
                </Row>
              )}
              {p.company && (
                <Row icon={Building2} label="Company">
                  <Link href={companyHref!} className="text-forest hover:underline">
                    {p.company.name}
                  </Link>
                </Row>
              )}
              {place && (
                <Row icon={MapPin} label="Location">
                  <FlagLabel label={place} code={placeFlag} />
                </Row>
              )}
              {industry && (
                <Row icon={Building2} label="Industry">
                  {industry}
                </Row>
              )}
            </dl>
          </Section>

          <ProfileLists workspaceId={ws} refId={ref} kind="people" inLists={lists.inLists} options={lists.options} />

          <Section icon={History} title="Recent activity" description="What your workspace did with this contact.">
            {activity.length === 0 ? (
              <p className="text-sm text-muted">Nothing yet. Adding it to a list or tracking it as a lead shows here.</p>
            ) : (
              <ol className="space-y-3 border-s border-line ps-4">
                {activity.map((a) => (
                  <li key={a.id} className="relative text-sm">
                    <span aria-hidden className="absolute -start-[21px] top-1.5 h-2.5 w-2.5 rounded-full bg-forest ring-2 ring-white" />
                    <span className="font-semibold">{a.who}</span>{" "}
                    {a.href ? (
                      <Link href={a.href} className="hover:underline">
                        {a.text}
                      </Link>
                    ) : (
                      a.text
                    )}
                    <span className="block text-[12px] text-muted">
                      <RelativeTime iso={a.at} />
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </Section>

          <Section icon={NotebookPen} title="Notes" description="Internal to your workspace.">
            <ContactNotes workspaceId={ws} refId={ref} leadId={lead?.id ?? null} notes={detail && detail.ok ? detail.notes : []} inAList={lists.inLists.length > 0 || lists.saved} />
          </Section>
        </aside>
      </div>
    </div>
  );
}
