// Index pages behind the menu's "View all" links (C-114): /industries, /professionals and /uae. Each is a
// directory of the live pages in its group, built only from those pages' own content (segments, titles
// searched, sectors and areas). No counts. The closing section is the homepage's own (founder, 2026-12-23).
import { ArrowRight, ArrowUpRight } from "lucide-react";
import type { ReactNode } from "react";
import { cx } from "@/components/ui";
import { INDUSTRY_CONTENT } from "@/lib/marketing/industries";
import { copyFor } from "@/lib/marketing/inventory";
import { LOCATION_CONTENT } from "@/lib/marketing/locations";
import { PROFESSIONAL_CONTENT } from "@/lib/marketing/professionals";
import { Breadcrumbs, breadcrumbLd, HomeClosing, JsonLd, Painted, WRAP } from "./kit";
import { SiteShell } from "./site-shell";

const SITE = "https://uaegtm.com";
type Shared = { app: string; contactEmail: string };

const industryName = (k: string) => INDUSTRY_CONTENT.find((i) => i.key === k)?.name;

function IndexFrame({ k, crumb, mark, app, contactEmail, children }: Shared & { k: string; crumb: string; mark: string; children: ReactNode }) {
  const copy = copyFor(k);
  return (
    <SiteShell app={app} contactEmail={contactEmail}>
      <JsonLd data={breadcrumbLd([{ name: "Home", url: `${SITE}/` }, { name: crumb, url: `${SITE}${copy.path}` }])} />
      <section className="pb-14 pt-10 md:pb-20 md:pt-14">
        <div className={WRAP}>
          <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: crumb }]} />
          <div className="mt-10 grid gap-8 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] lg:items-end">
            <h1 className="display max-w-[15ch] text-[44px] text-black md:text-[72px]"><Painted text={copy.h1} mark={mark} /></h1>
            <div>
              <p className="text-[19px] font-medium leading-8 text-black">{copy.tagline}</p>
              <p className="mt-3 text-[16px] leading-7 text-cream-muted">{copy.body}</p>
              <a href={`${app}/app/search`} className="pill pill-olive pill-lg mt-7">{copy.cta}<ArrowRight size={17} aria-hidden /></a>
            </div>
          </div>
        </div>
      </section>
      <div className="pb-36">{children}</div>
      <HomeClosing signUp={`${app}/sign-up`} mail={`mailto:${contactEmail}`} />
    </SiteShell>
  );
}

/** /industries: an editorial index, one row per sector with its own segments. */
export function IndustriesIndex(p: Shared) {
  return (
    <IndexFrame {...p} k="industries" crumb="Industries" mark="Pick yours.">
      <section aria-labelledby="sectors-title" className={WRAP}>
        <h2 id="sectors-title" className="sr-only">All industries</h2>
        <ul className="grid border-t border-black/15 md:grid-cols-2 md:gap-x-12">
          {INDUSTRY_CONTENT.map((i) => (
            <li key={i.key} className="border-b border-black/15">
              <a href={copyFor(i.key).path} className="group flex items-start justify-between gap-6 py-7 focus-visible:outline-offset-4">
                <span className="min-w-0">
                  <span className="display block text-[30px] text-black transition-colors group-hover:text-olive md:text-[36px]">{i.name}</span>
                  <span className="mt-2 block text-[14.5px] leading-6 text-cream-muted">{i.segments.map(([s]) => s).join(", ")}</span>
                </span>
                <span aria-hidden className="mt-2 flex size-10 shrink-0 items-center justify-center rounded-full border border-black/15 text-black transition-colors group-hover:border-olive group-hover:bg-olive group-hover:text-cream"><ArrowUpRight size={18} /></span>
              </a>
            </li>
          ))}
        </ul>
      </section>
    </IndexFrame>
  );
}

const ROLE_GROUPS: [string, string, string[]][] = [
  ["The C-suite", "They set the budget and the direction.", ["ceos", "cfos", "ctos", "cmos", "coos"]],
  ["Founders and owners", "At smaller firms, the person who signs is often the person who started it.", ["founders", "owners", "managing-directors"]],
  ["Department heads", "They own the problem you solve, and often the shortlist.", ["sales-directors", "marketing-directors", "business-development-directors", "hr-directors", "it-directors", "operations-managers", "procurement-managers"]],
];

/** /professionals: roles grouped by where they sit, each with the exact titles its page searches for. */
export function ProfessionalsIndex(p: Shared) {
  return (
    <IndexFrame {...p} k="professionals" crumb="Professionals" mark="where they sit.">
      <div className={cx(WRAP, "space-y-16")}>
        {ROLE_GROUPS.map(([title, line, keys]) => (
          <section key={title} aria-labelledby={`g-${keys[0]}`} className="grid gap-6 border-t border-black/15 pt-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,2.2fr)] lg:gap-12">
            <div>
              <h2 id={`g-${keys[0]}`} className="display text-[30px] text-black md:text-[38px]">{title}</h2>
              <p className="mt-3 max-w-[22rem] text-[15.5px] leading-7 text-cream-muted">{line}</p>
            </div>
            <ul className="grid gap-3 sm:grid-cols-2">
              {keys.map((k) => {
                const r = PROFESSIONAL_CONTENT.find((x) => x.key === k)!;
                return (
                  <li key={k}>
                    <a href={copyFor(k).path} className="group flex h-full flex-col rounded-2xl border border-black/10 bg-white p-5 transition-colors hover:border-olive">
                      <span className="flex items-center justify-between text-[17px] font-semibold text-black">{r.name}<ArrowRight size={16} aria-hidden className="text-olive transition-transform group-hover:translate-x-0.5" /></span>
                      <span className="mt-3 flex flex-wrap gap-1.5">
                        {r.titles.map((t) => <span key={t} className="rounded-full bg-cream px-2.5 py-1 text-[12.5px] font-medium text-black">{t}</span>)}
                      </span>
                    </a>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
    </IndexFrame>
  );
}

/** /uae: the seven emirates as rows, each with the sectors and areas its page covers. */
export function LocationsIndex(p: Shared) {
  return (
    <IndexFrame {...p} k="locations" crumb="Locations" mark="seven different markets.">
      <section aria-labelledby="emirates-title" className={WRAP}>
        <h2 id="emirates-title" className="sr-only">All seven emirates</h2>
        <ul className="overflow-hidden rounded-[28px] border border-black/10 bg-white">
          {LOCATION_CONTENT.map((l, i) => (
            <li key={l.key} className={cx(i > 0 && "border-t border-black/10")}>
              <a href={copyFor(l.key).path} className="group grid gap-4 px-6 py-7 transition-colors hover:bg-sage-faint md:grid-cols-[minmax(0,1.1fr)_minmax(0,1.4fr)_minmax(0,1.4fr)_auto] md:items-center md:gap-8 md:px-8">
                <span className="display text-[30px] text-black md:text-[34px]">{l.name}</span>
                <span className="text-[14.5px] leading-6">
                  <span className="block text-[12px] font-semibold text-olive">Sectors</span>
                  <span className="text-cream-muted">{l.sectors.map(industryName).filter(Boolean).join(", ")}</span>
                </span>
                <span className="text-[14.5px] leading-6">
                  <span className="block text-[12px] font-semibold text-olive">Areas</span>
                  <span className="text-cream-muted">{l.areas.slice(0, 3).map(([a]) => a).join(", ")}</span>
                </span>
                <span aria-hidden className="hidden size-10 items-center justify-center rounded-full border border-black/15 transition-colors group-hover:border-olive group-hover:bg-olive group-hover:text-cream md:flex"><ArrowUpRight size={18} /></span>
              </a>
            </li>
          ))}
        </ul>
      </section>
    </IndexFrame>
  );
}
