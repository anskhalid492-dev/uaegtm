// Product landing page (C-106, C-107, refined C-111): hero, what you get, search and filter, sample data,
// built for, markets, FAQ, closing section. Content from src/lib/marketing/funnel.ts, headline/SEO copy from
// the content inventory. Every highlight is the Olive Forest box. Pre-launch honesty: buttons go to sign-up
// (which states whether registration is open), page anchors, real landing pages or an email to the contact
// address; no prices.
import { ArrowRight, Building2, Download, FileSpreadsheet, Lock, Mail, MapPin, Store, Tag, UsersRound } from "lucide-react";
import { cx } from "@/components/ui";
import type { Availability, FunnelContent } from "@/lib/marketing/funnel";
import { copyFor } from "@/lib/marketing/inventory";
import type { ProductContent } from "@/lib/marketing/products";
import { INDUSTRY_MENU, INDUSTRY_PAGES, LOCATION_PAGES } from "@/lib/marketing/site-map";
import { FunnelDemo } from "./funnel-demo";
import { ProductHero } from "./product-hero";
import { breadcrumbLd, Eyebrow, FaqList, faqLd, H2, JsonLd, Mark, Painted, Underlink, WRAP } from "./kit";
import { SiteShell } from "./site-shell";

const SITE = "https://uaegtm.com";

const csvHref = (rows: string[][]) =>
  `data:text/csv;charset=utf-8,${encodeURIComponent(rows.map((r) => r.map((v) => `"${v.replace(/"/g, '""')}"`).join(",")).join("\r\n"))}`;

/** Centred section heading, as on the homepage. */
function Head({ id, eyebrow, title, mark, children, dark }: { id: string; eyebrow: string; title: string; mark: string; children?: React.ReactNode; dark?: boolean }) {
  return (
    <div className="text-center">
      <Eyebrow dark={dark}>{eyebrow}</Eyebrow>
      <h2 id={id} className={cx(dark ? "display text-[36px] md:text-[52px]" : H2, "mx-auto mt-5 max-w-[18ch] text-balance")}><Painted text={title} mark={mark} dark={dark} /></h2>
      {children && <p className={cx("mx-auto mt-5 max-w-[36rem] text-[17px] leading-8", dark ? "text-cream/85" : "text-cream-muted")}>{children}</p>}
    </div>
  );
}

const GROUP_ICON: Record<string, typeof Building2> = { Companies: Building2, "Decision-makers": UsersRound, "Local businesses": Store, Identity: Building2, "Size and age": Building2, Reachability: Lock, "What and where": MapPin, Reputation: Tag, "Online presence": Store, "The person": UsersRound, "Their employer": Building2, "Reaching them": Lock };

function FieldChip({ name, a }: { name: string; a: Availability }) {
  return (
    <li className={cx("inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[13.5px] font-semibold leading-5", a === "always" ? "bg-olive text-cream" : "border border-black/12 bg-white text-black")}>
      {a === "always" ? <span aria-hidden className="size-1.5 rounded-full bg-cream" /> : <span aria-hidden className="size-1.5 rounded-full border border-olive" />}
      {name}
      <span className="sr-only">{a === "always" ? " (on every record)" : " (when the source has it)"}</span>
    </li>
  );
}

/** The sample download, drawn as the spreadsheet it opens as. */
function SampleSheet({ name, csv }: { name: string; csv: string[][] }) {
  const [, header, ...rows] = csv;
  const letters = header.map((_, i) => String.fromCharCode(65 + i));
  return (
    <figure className="overflow-hidden rounded-[22px] border border-black/10 bg-white shadow-[0_2px_6px_-2px_rgb(48_52_45/0.12),0_40px_80px_-40px_rgb(48_52_45/0.55)]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/[0.08] bg-[#FBF8F2] px-4 py-3">
        <span className="flex min-w-0 items-center gap-2.5">
          <span aria-hidden className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-olive text-cream"><FileSpreadsheet size={16} /></span>
          <span className="min-w-0">
            <span className="block truncate text-[13.5px] font-semibold text-black">{name}</span>
            <span className="block text-[11.5px] text-cream-muted">Fictional records · contact values never included</span>
          </span>
        </span>
        <a href={csvHref(csv)} download={name} className="pill pill-olive"><Download size={15} aria-hidden />Download sample CSV</a>
      </div>
      <div tabIndex={0} role="region" aria-label="Sample records (fictional)" className="relative overflow-x-auto">
        <table className="w-full min-w-[960px] border-collapse text-left text-[12.5px]">
          <caption className="sr-only">Sample records, fictional demonstration data</caption>
          <thead>
            <tr aria-hidden className="bg-[#F6F3EC] text-[10.5px] font-semibold text-cream-muted">
              <td className="w-9 border-b border-r border-black/[0.08]" />
              {letters.map((l) => <td key={l} className="border-b border-r border-black/[0.08] px-3 py-1 text-center">{l}</td>)}
            </tr>
            <tr>
              <td aria-hidden className="border-b border-r border-black/[0.08] bg-[#F6F3EC] text-center text-[10.5px] font-semibold text-cream-muted">1</td>
              {header.map((h) => <th key={h} scope="col" className="whitespace-nowrap border-b border-r border-black/[0.08] bg-sage-faint px-3 py-2 font-semibold text-olive-dark">{h}</th>)}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i}>
                <td aria-hidden className="border-b border-r border-black/[0.08] bg-[#F6F3EC] text-center text-[10.5px] font-semibold text-cream-muted">{i + 2}</td>
                {r.map((v, j) => (
                  <td key={j} className="whitespace-nowrap border-b border-r border-black/[0.08] px-3 py-2 text-black">
                    {v === "on file (hidden)" ? <span className="inline-flex items-center gap-1 rounded-md bg-sage-faint px-1.5 py-0.5 text-[11px] font-semibold text-olive-dark"><Lock size={10} aria-hidden />Hidden</span> : v}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </figure>
  );
}

export function FunnelPage({ funnel: f, product: p, app, contactEmail }: { funnel: FunnelContent; product: ProductContent; app: string; contactEmail: string }) {
  const copy = copyFor(f.key);
  const signUp = `${app}/sign-up`;
  const mail = (subject: string) => `mailto:${contactEmail}?subject=${encodeURIComponent(subject)}`;
  const industries = INDUSTRY_MENU.map((k) => INDUSTRY_PAGES.find((x) => x.key === k)!);

  return (
    <SiteShell app={app} contactEmail={contactEmail}>
      <JsonLd data={breadcrumbLd([{ name: "Home", url: `${SITE}/` }, { name: p.crumb, url: `${SITE}${copy.path}` }])} />
      <JsonLd data={faqLd(f.faqs)} />

      {/* 1. Hero (C-113): the same layout on every product page, opening on the page's own search screen. */}
      <ProductHero f={f} copy={copy} crumb={p.crumb} signUp={signUp} />

      {/* 2. What you get: the fields per record type, as chips (solid on every record, outlined when on file). */}
      <section id="fields" aria-labelledby="get-title" className="scroll-mt-20 border-t border-black/[0.06] bg-white py-20 md:py-28">
        <div className={WRAP}>
          <Head id="get-title" eyebrow="What you get" title={f.get.title} mark={f.get.mark}>{f.get.intro}</Head>
          <p className="mt-8 flex flex-wrap justify-center gap-x-6 gap-y-2 text-[13.5px] text-black" aria-label="Key">
            <span className="inline-flex items-center gap-2"><span aria-hidden className="size-2.5 rounded-full bg-olive" />On every record</span>
            <span className="inline-flex items-center gap-2"><span aria-hidden className="size-2.5 rounded-full border-2 border-olive" />When the source has it</span>
          </p>
          <div className="mt-10 grid gap-px overflow-hidden rounded-[28px] border border-black/10 bg-black/10 lg:grid-cols-3">
            {f.get.groups.map((g) => {
              const Icon = GROUP_ICON[g.name] ?? Tag;
              return (
                <div key={g.name} className="bg-cream p-7">
                  <h3 className="flex items-center gap-2.5 text-[19px] font-bold tracking-tight text-black">
                    <span aria-hidden className="flex size-9 items-center justify-center rounded-xl bg-white text-olive shadow-[0_2px_6px_-2px_rgb(48_52_45/0.2)]"><Icon size={17} /></span>
                    {g.name}
                  </h3>
                  <ul className="mt-5 flex flex-wrap gap-2">{g.fields.map(([name, a]) => <FieldChip key={name} name={name} a={a} />)}</ul>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 3. Search and filter: one search, step by step, in the app screen. */}
      <section id="search" aria-labelledby="demo-title" className="scroll-mt-20 bg-olive py-20 text-cream md:py-28">
        <div className={WRAP}>
          <Head id="demo-title" eyebrow="Search and filter" title={f.demo.title} mark={f.demo.mark} dark>One search, from a single word to the records worth keeping. Click through the steps.</Head>
          <div className="mt-12"><FunnelDemo steps={f.demo.steps} /></div>
        </div>
      </section>

      {/* 4. Sample data: the CSV as the spreadsheet it opens as. */}
      <section id="sample" aria-labelledby="sample-title" className="scroll-mt-20 py-20 md:py-28">
        <div className={WRAP}>
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] lg:items-end lg:gap-14">
            <div>
              <Eyebrow>Sample data</Eyebrow>
              <h2 id="sample-title" className={cx(H2, "mt-5 max-w-[16ch] text-balance")}>Don&apos;t take our word for it. <Mark>Look at the data.</Mark></h2>
            </div>
            <p className="max-w-[30rem] text-[17px] leading-8 text-cream-muted lg:pb-2">The columns an export gives you, filled with fictional records. Contact details show as hidden: they appear only after you reveal them.</p>
          </div>
          <div className="mt-10"><SampleSheet name={f.preview.csvName} csv={f.preview.csv} /></div>
        </div>
      </section>

      {/* 5. Built for */}
      <section aria-labelledby="who-title" className="scroll-mt-20 bg-white py-20 md:py-28">
        <div className={WRAP}>
          <Head id="who-title" eyebrow="Built for" title={f.audiences.title} mark={f.audiences.mark} />
          <ul className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {f.audiences.items.map(([who, use]) => (
              <li key={who} className="rounded-3xl border border-black/10 bg-cream p-6">
                <h3 className="text-lg font-bold tracking-tight text-black">{who}</h3>
                <p className="mt-2 text-sm leading-6 text-cream-muted">{use}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* 6. Start from a market: an index of the industry and emirate pages. */}
      <section aria-labelledby="markets-title" className="scroll-mt-20 py-20 md:py-28">
        <div className={cx(WRAP, "grid gap-12 lg:grid-cols-[minmax(0,0.75fr)_minmax(0,1.25fr)] lg:gap-16")}>
          <div>
            <Eyebrow>Markets</Eyebrow>
            <h2 id="markets-title" className={cx(H2, "mt-5 max-w-[11ch] text-balance")}>Or start from <Mark>a market.</Mark></h2>
            <p className="mt-5 max-w-[24rem] text-[17px] leading-8 text-cream-muted">Each industry and emirate has its own page, with the businesses, roles and filters that matter there.</p>
          </div>
          <div className="grid gap-10 sm:grid-cols-2">
            {([["By industry", industries, Tag], ["By emirate", LOCATION_PAGES, MapPin]] as const).map(([label, pages, Icon]) => (
              <nav key={label} aria-label={label}>
                <h3 className="flex items-center gap-2 border-b-2 border-black pb-3 text-[15px] font-bold text-black"><Icon size={15} aria-hidden className="text-olive" />{label}</h3>
                <ul>
                  {pages.map((x) => (
                    <li key={x.path}>
                      <a href={x.path} className="group flex items-center justify-between gap-3 border-b border-black/10 py-3 text-[17px] font-semibold text-black transition-colors hover:text-olive">
                        {x.label}
                        <ArrowRight size={16} aria-hidden className="text-olive transition-transform group-hover:translate-x-1" />
                      </a>
                    </li>
                  ))}
                </ul>
              </nav>
            ))}
          </div>
        </div>
      </section>

      {/* 7. FAQ */}
      <section id="faq" aria-labelledby="faq-title" className="scroll-mt-20 border-t border-black/[0.06] bg-white py-20 md:py-28">
        <div className={cx(WRAP, "grid gap-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]")}>
          <div>
            <Eyebrow>FAQ</Eyebrow>
            <h2 id="faq-title" className={cx(H2, "mt-5 max-w-[14ch]")}>What buyers ask <Mark>first</Mark></h2>
            <p className="mt-5 max-w-[26rem] text-[17px] leading-8 text-cream-muted">Anything else? We read every email.</p>
            <div className="mt-6"><Underlink href={mail(`Question about the ${p.crumb}`)}>Email {contactEmail}</Underlink></div>
          </div>
          <FaqList items={f.faqs} />
        </div>
      </section>

      {/* 8. Closing section: zig-zag edge into black, as on the homepage */}
      <section aria-labelledby="final-title" className="relative bg-black text-cream">
        <svg aria-hidden viewBox="0 0 1200 80" preserveAspectRatio="none" className="absolute -top-[79px] left-0 h-20 w-full text-black">
          <path fill="currentColor" d="M0 80 L0 40 L60 10 L130 45 L210 5 L300 42 L380 14 L470 48 L560 0 L650 44 L740 12 L830 46 L920 8 L1010 42 L1100 16 L1200 50 L1200 80 Z" />
        </svg>
        <div className={cx(WRAP, "py-24 text-center md:py-28")}>
          <h2 id="final-title" className="display mx-auto max-w-[16ch] text-[42px] md:text-[64px]"><Painted text={f.final.title} mark={f.final.mark} dark /></h2>
          <p className="mx-auto mt-6 max-w-[32rem] text-[17px] leading-8 text-cream/80">{f.final.line}</p>
          <div className="mt-10 flex flex-wrap justify-center gap-3">
            <a href={signUp} className="pill pill-sage pill-lg">Explore the Database<ArrowRight size={17} aria-hidden /></a>
            <a href={mail(`Sample request: ${p.crumb}`)} className="pill pill-lg border border-white/25 text-cream hover:bg-white/10"><Mail size={16} aria-hidden />Request a Sample</a>
          </div>
        </div>
      </section>
    </SiteShell>
  );
}
