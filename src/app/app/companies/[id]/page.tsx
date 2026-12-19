import type { Metadata } from "next";
import { FeatureState } from "@/components/app/feature-state";
import { RecordHeader } from "@/components/app/record-header";
import { ContactPanelFields } from "@/components/b2b/contact-panel";
import { FlagLabel } from "@/components/search/cells";
import { capital, Facts, OnFileList, PeopleList, placeLabel } from "@/components/b2b/profile-parts";
import { SaveButton } from "@/components/lists/list-controls";
import { ProfileLists } from "@/components/lists/profile-lists";
import { DetailLayout } from "@/components/patterns";
import { Mail, Phone } from "lucide-react";
import { Panel, StatCard } from "@/components/ui";
import { initials } from "@/lib/workspaces/model";
import { loadProfile } from "@/lib/b2b/profile-load";
import { listContext } from "@/lib/lists/service";
import { requireActiveWorkspacePage } from "@/lib/workspaces/server";

export const dynamic = "force-dynamic";

// A figure the source didn't give is said plainly, in a quieter style than real numbers.
const NR = <span className="text-base font-normal text-muted">Not reported</span>;
export const metadata: Metadata = { title: "Company · UAEGTM" };

const external = (url: string, label: string) => (
  <a href={url} target="_blank" rel="noopener noreferrer nofollow" className="text-brand-green underline-offset-2 hover:underline">
    {label}
  </a>
);

const Tags = ({ items }: { items: string[] }) => (
  <ul className="flex flex-wrap gap-1.5 text-xs">
    {items.map((t) => (
      <li key={t} className="rounded border border-line px-2 py-0.5">
        {t}
      </li>
    ))}
  </ul>
);

// A published company. Same rules as the person page: published records only, privacy checked,
// contact values masked on the server until this workspace unlocks them.
export default async function CompanyPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { core, context, actor } = await requireActiveWorkspacePage();
  const ws = context.workspace.id;
  const r = await loadProfile("company", id, { userId: actor.userId, workspaceId: ws });
  if (r.state !== "ok") return <FeatureState kind={r.state} what="company" back={{ href: "/app/companies", label: "Back to Companies" }} />;
  const c = r.value;
  const ref = `b2b:${c.id}`;
  const [emirateRows, lists] = await Promise.all([core.prepare("SELECT code, name_en FROM emirates").all<{ code: string; name_en: string }>(), listContext(core, actor, ws, ref)]);
  const emirates = new Map(emirateRows.results.map((e) => [e.code, e.name_en]));
  const hq = placeLabel([c.hq.city, c.hq.emirate ? emirates.get(c.hq.emirate) : null, c.hq.country]);
  const hqFlag = c.hq.emirate ? "AE" : c.hq.country;

  return (
    <DetailLayout
      summary={
        <>
          <StatCard label="Employees" value={c.employees !== null ? c.employees.toLocaleString("en-US") : c.sizeBand ? c.sizeBand : NR} />
          <StatCard label="People in UAEGTM" value={c.peopleTotal.toLocaleString("en-US")} hint="Published contacts at this company" />
          <StatCard label="Founded" value={c.foundedYear ? String(c.foundedYear) : NR} />
          <StatCard label="Headquarters" value={hq ? <span className="text-base"><FlagLabel label={hq} code={hqFlag} /></span> : NR} />
        </>
      }
      header={
        <RecordHeader
          crumbs={[{ label: "Companies", href: "/app/companies" }, { label: c.name }]}
          title={c.name}
          avatar={initials(c.name)}
          subtitle={c.domain ? (c.website ? external(c.website, c.domain) : c.domain) : null}
          facts={[c.industry ? capital(c.industry) : null, hq || null, c.employees !== null ? `${c.employees.toLocaleString("en-US")} employees` : c.sizeBand ? `${c.sizeBand} employees` : null]}
          actions={<SaveButton workspaceId={ws} refId={ref} saved={lists.saved} />}
        />
      }
      aside={
        <>
          <ProfileLists workspaceId={ws} refId={ref} kind="companies" inLists={lists.inLists} options={lists.options} />
          <Panel title="About">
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
                ["Headquarters", hq ? <FlagLabel label={hq} code={hqFlag} /> : null],
                ["Address", c.hq.address],
              ]}
            />
            {c.socials.length > 0 && (
              <p className="mt-4 flex flex-wrap gap-3 text-sm">
                {c.socials.map((s) => (
                  <span key={s.url}>{external(s.url, capital(s.network))}</span>
                ))}
              </p>
            )}
          </Panel>
        </>
      }
    >
      <Panel title="Contact details" description="Values stay partly hidden until your workspace reveals them. You see the cost first; nothing is charged until you confirm.">
        <ContactPanelFields
          core={core}
          workspaceId={ws}
          refId={ref}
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
      </Panel>
      <Panel title={`People (${c.peopleTotal.toLocaleString("en-US")})`}>
        <PeopleList people={c.people} total={c.peopleTotal} empty="No published people at this company yet." searchHref={c.peopleTotal > 0 ? `/app/people?company=${c.id}` : undefined} />
      </Panel>
      {c.technologies.length > 0 && (
        <Panel title="Technologies" description="As reported by the source.">
          <Tags items={c.technologies} />
        </Panel>
      )}
      {c.keywords.length > 0 && (
        <Panel title="Keywords" description="As reported by the source.">
          <Tags items={c.keywords} />
        </Panel>
      )}
    </DetailLayout>
  );
}
