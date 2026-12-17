import type { Metadata } from "next";
import { FeatureState } from "@/components/app/feature-state";
import { Breadcrumbs, PageHeader, Panel } from "@/components/ui";
import { capital, Facts, OnFileList, PeopleList } from "@/components/b2b/profile-parts";
import { loadProfile } from "@/lib/b2b/profile-load";
import { ContactPanelFields } from "@/components/b2b/contact-panel";
import { ProfileLists } from "@/components/lists/profile-lists";
import { requireActiveWorkspacePage } from "@/lib/workspaces/server";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Company · UAEGTM" };

const external = (url: string, label: string) => (
  <a href={url} target="_blank" rel="noopener noreferrer nofollow" className="text-brand-green hover:underline">
    {label}
  </a>
);

export default async function CompanyPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { core, context, actor } = await requireActiveWorkspacePage();
  const r = await loadProfile("company", id, { userId: actor.userId, workspaceId: context.workspace.id });
  if (r.state !== "ok") return <FeatureState kind={r.state} what="company" back={{ href: "/app/companies", label: "Back to Companies" }} />;
  const c = r.value;
  const emirates = new Map((await core.prepare("SELECT code, name_en FROM emirates").all<{ code: string; name_en: string }>()).results.map((e) => [e.code, e.name_en]));
  const hq = [c.hq.city, c.hq.emirate ? emirates.get(c.hq.emirate) : null, c.hq.country].filter(Boolean).join(", ");
  return (
    <div className="space-y-6">
      <Breadcrumbs collapse="parent" items={[{ label: "Companies", href: "/app/companies" }, { label: c.name }]} />
      <PageHeader title={c.name} description={[c.industry ? capital(c.industry) : null, hq || null].filter(Boolean).join(" · ") || undefined} />
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Panel title="Company">
            {c.description && <p className="mb-4 max-w-prose text-sm">{c.description}</p>}
            <Facts
              rows={[
                ["Also known as", c.altName],
                ["Domain", c.domain],
                ["Website", c.website ? external(c.website, c.domain ?? "Website") : null],
                ["LinkedIn", c.linkedinUrl ? external(c.linkedinUrl, "Company page") : null],
                ["Industry", c.industry ? capital(c.industry) : null],
                ["Employees", c.employees !== null ? c.employees.toLocaleString("en-US") : null],
                ["Size", c.sizeBand ? `${c.sizeBand} employees` : null],
                ["Annual revenue", c.annualRevenue !== null ? `${c.annualRevenue.toLocaleString("en-US")} (as reported; currency not stated)` : null],
                ["Founded", c.foundedYear],
                ["Type", c.companyType],
                ["Headquarters", hq || null],
                ["Address", c.hq.address],
              ]}
            />
            {c.socials.length > 0 && (
              <p className="mt-3 flex flex-wrap gap-3 text-sm">
                {c.socials.map((s) => (
                  <span key={s.url}>{external(s.url, capital(s.network))}</span>
                ))}
              </p>
            )}
          </Panel>
          <Panel title={`People (${c.peopleTotal.toLocaleString("en-US")})`}>
            <PeopleList people={c.people} total={c.peopleTotal} empty="No published people at this company yet." />
          </Panel>
        </div>
        <div className="space-y-6">
          <ProfileLists core={core} actor={actor} workspaceId={context.workspace.id} refId={`b2b:${c.id}`} kind="companies" />
          <Panel title="Contact details" description="Shown partly hidden until your workspace unlocks them.">
            <ContactPanelFields
              core={core}
              workspaceId={context.workspace.id}
              refId={`b2b:${c.id}`}
              labels={{ email: "General email (e.g. info@)", phone: "Main phone (switchboard)" }}
              fallback={
                <OnFileList
                  items={[
                    ["Main phone (switchboard)", c.onFile.companyPhone],
                    ["General email (e.g. info@)", c.onFile.genericEmail],
                  ]}
                />
              }
            />
          </Panel>
          {c.technologies.length > 0 && (
            <Panel title="Technologies" description="As reported by the source.">
              <ul className="flex flex-wrap gap-1.5 text-xs">
                {c.technologies.map((t) => (
                  <li key={t} className="rounded border border-line px-2 py-0.5">
                    {t}
                  </li>
                ))}
              </ul>
            </Panel>
          )}
          {c.keywords.length > 0 && (
            <Panel title="Keywords" description="As reported by the source.">
              <ul className="flex flex-wrap gap-1.5 text-xs">
                {c.keywords.map((t) => (
                  <li key={t} className="rounded border border-line px-2 py-0.5">
                    {t}
                  </li>
                ))}
              </ul>
            </Panel>
          )}
        </div>
      </div>
    </div>
  );
}
