// Public Press & Media Kit (C-144). Everything shown comes from published rows (Admin → Marketing → Press &
// Media Kit) or confirmed brand decisions (src/lib/press/brand.ts); a section with nothing published is left
// out, along with its link in the section bar. No figures, logos of others, testimonials or claims are added here.
import { Download, ExternalLink, Mail, Maximize2, Play } from "lucide-react";
import type { ReactNode } from "react";
import { VideoEmbed } from "@/components/blog/blog-tools";
import { ArticleBody } from "@/components/help/article-body";
import { cx } from "@/components/ui";
import { parse, videoOf } from "@/lib/help/markdown";
import { LOGO_DONTS, LOGO_RULES, LOGO_VERSIONS, PALETTE, TYPOGRAPHY } from "@/lib/press/brand";
import { durationText, type Item, type publicKit } from "@/lib/press/service";
import { Breadcrumbs, Eyebrow, H2, Mark, WRAP } from "./kit";
import { CopyButton, SectionBar } from "./press-tools";

type Kit = Awaited<ReturnType<typeof publicKit>>;
export type PressProps = { kit: Kit; availability: string; contactEmail: string; signUp: string };

const SECTION = "scroll-mt-[150px] py-20 md:py-28";
const kb = (n: number) => (n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
const dims = (i: Item) => (i.width && i.height ? `${i.width} × ${i.height}` : "");

/** Where the page shows an item: official screenshots have a lighter display copy; uploads come through /press/files. */
export function viewSrc(i: Item): string {
  if (i.source === "official" && i.kind === "screenshot") return i.staticPath!.replace(/\/screenshots\/([^/]+)\.(png|jpg)$/, "/screenshots/display/$1.webp");
  return i.source === "official" ? i.staticPath! : `/press/files/${i.id}?v=${i.version}`;
}
const fullSrc = (i: Item) => (i.source === "official" ? i.staticPath! : `/press/files/${i.id}?v=${i.version}`);
const downloadHref = (i: Item) => `/press/files/${i.id}?download=1`;

function SectionHead({ id, eyebrow, title, line }: { id: string; eyebrow: string; title: ReactNode; line?: string }) {
  return (
    <div className="max-w-[46rem]">
      <Eyebrow>{eyebrow}</Eyebrow>
      <h2 id={`${id}-title`} className={cx(H2, "mt-5")}>{title}</h2>
      {line && <p className="mt-5 text-[17px] leading-8 text-cream-muted">{line}</p>}
    </div>
  );
}

function DownloadLink({ href, children, label, dark }: { href: string; children: ReactNode; label: string; dark?: boolean }) {
  return (
    <a href={href} download aria-label={label} className={cx("inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[13px] font-semibold transition-colors", dark ? "border-cream/30 text-cream hover:bg-cream/10" : "border-black/15 bg-white text-black hover:border-olive hover:text-olive")}>
      <Download size={14} aria-hidden />
      {children}
    </a>
  );
}

/** Brand files with the same name are one asset in several formats. */
function groupByTitle(items: Item[]) {
  const out: { title: string; files: Item[] }[] = [];
  for (const i of items) {
    const g = out.find((x) => x.title === i.title);
    if (g) g.files.push(i);
    else out.push({ title: i.title, files: [i] });
  }
  return out;
}
const BG = { light: "bg-white", dark: "bg-olive", any: "bg-sage-faint" } as const;
const BG_LABEL = { light: "For light backgrounds", dark: "For dark backgrounds", any: "Any background" } as const;

function Hero({ kit }: { kit: Kit }) {
  const shot = kit.screenshots.find((s) => s.title === "People search") ?? kit.screenshots[0];
  return (
    <section className="pb-16 pt-10 md:pb-24 md:pt-14">
      <div className={WRAP}>
        <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "Press & media kit" }]} />
        <div className="mt-10 grid items-center gap-12 lg:grid-cols-[1.05fr_1fr]">
          <div>
            <Eyebrow>Official media resources</Eyebrow>
            <h1 className="display mt-6 text-[44px] leading-[1.02] text-black md:text-[68px]">Everything you need to know about <Mark>UAEGTM.</Mark></h1>
            <p className="mt-6 max-w-[36rem] text-[18px] leading-8 text-cream-muted">Explore UAEGTM&apos;s brand assets, product visuals, company information and media resources. Everything you need to introduce, feature or write about UAEGTM.</p>
            <div className="mt-9 flex flex-wrap gap-3">
              {kit.package ? (
                <a href="/press/download" download className="pill pill-olive"><Download size={17} aria-hidden />Download press kit</a>
              ) : null}
              {kit.brand.length > 0 && <a href="#brand-assets" className={cx("pill", kit.package ? "pill-light" : "pill-olive")}>Explore brand assets</a>}
            </div>
            {kit.package && <p className="mt-4 text-sm text-cream-muted">ZIP, {kb(kit.package.bytes ?? 0)}, version {kit.package.version}, updated {kit.package.builtAt?.slice(0, 10)}</p>}
          </div>
          <div className="relative pb-10 lg:pb-14">
            <div className="aspect-[4/3] rounded-[28px] bg-olive p-9 shadow-[0_30px_60px_-35px_rgb(36_75_59/0.7)] md:p-12">
              {/* The official logo for dark backgrounds, shipped in /brand. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/brand/lockup-on-dark.svg" alt="UAEGTM logo" width={1476} height={278} className="w-[52%] max-w-[300px]" />
            </div>
            {shot && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={viewSrc(shot)} alt={shot.alt} width={1440} height={900} className="absolute -bottom-2 right-[-4%] w-[80%] rounded-xl border border-black/10 bg-white shadow-[0_24px_50px_-24px_rgb(48_52_45/0.55)]" />
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

function About({ texts }: { texts: Kit["texts"] }) {
  const rows = ([["One-line description", "one-line description", texts.one_line], ["Short description", "short description", texts.short], ["Full description", "full description", texts.full]] as const).filter((r) => r[2]);
  return (
    <section id="about" aria-labelledby="about-title" className={SECTION}>
      <div className={WRAP}>
        <SectionHead id="about" eyebrow="About UAEGTM" title={<>Describe UAEGTM <Mark>in your words</Mark>, or ours.</>} line="Three approved descriptions, from one sentence to a full overview. Copy whichever fits your piece." />
        <div className="mt-14 divide-y divide-black/10 border-y border-black/10">
          {rows.map(([title, label, text]) => (
            <article key={title} className="grid gap-5 py-10 md:grid-cols-[220px_1fr] md:gap-12">
              <div className="flex items-start justify-between gap-4 md:flex-col md:justify-start">
                <h3 className="text-[15px] font-semibold text-black">{title}</h3>
                <CopyButton text={text!} label={label} />
              </div>
              <div className={cx("max-w-[46rem] space-y-5 text-black/85", title === "One-line description" ? "text-[22px] font-medium leading-9 text-black" : "text-[17px] leading-8")}>
                {text!.split(/\n{2,}/).map((p, i) => <p key={i}>{p}</p>)}
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

function BrandAssets({ brand, guidelines }: { brand: Item[]; guidelines: Item[] }) {
  const groups = groupByTitle(brand);
  return (
    <section id="brand-assets" aria-labelledby="brand-assets-title" className={SECTION}>
      <div className={WRAP}>
        <SectionHead id="brand-assets" eyebrow="Brand assets" title={<>The official <Mark>UAEGTM logo</Mark> files.</>} line="Every version of the logo, the Gateway symbol and the app icon, as SVG for any size and PNG for quick use." />
        <ul className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {groups.map((g) => {
            const preview = g.files.find((f) => f.format === "SVG") ?? g.files[0];
            const dark = preview.background === "dark";
            return (
              <li key={g.title} className="flex flex-col overflow-hidden rounded-3xl border border-black/10 bg-white">
                <div className={cx("flex aspect-[16/10] items-center justify-center p-10", BG[preview.background])}>
                  {/* Official brand files: SVG and PNG from /brand or admin uploads served by /press/files. */}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={viewSrc(preview)} alt={preview.alt} loading="lazy" className={cx("max-h-full", preview.kind === "logo" ? "w-[78%]" : "w-[34%]")} />
                </div>
                <div className="flex flex-1 flex-col gap-3 p-6">
                  <h3 className="text-[16px] font-semibold text-black">{g.title}</h3>
                  {preview.description && <p className="text-sm leading-6 text-cream-muted">{preview.description}</p>}
                  <p className={cx("w-fit rounded-full px-2.5 py-0.5 text-xs font-semibold", dark ? "bg-olive text-cream" : "bg-sage text-olive-dark")}>{BG_LABEL[preview.background]}</p>
                  <div className="mt-auto flex flex-wrap gap-2 pt-2">
                    {g.files.filter((f) => f.downloadable).map((f) => (
                      <DownloadLink key={f.id} href={downloadHref(f)} label={`Download ${g.title} as ${f.format}${dims(f) && f.format !== "SVG" ? `, ${dims(f)} pixels` : ""}`}>
                        {f.format}{f.format !== "SVG" && dims(f) ? ` ${dims(f)}` : ""}
                      </DownloadLink>
                    ))}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
        {guidelines.length > 0 && (
          <div className="mt-10 rounded-3xl border border-black/10 bg-white p-6">
            <h3 className="text-[16px] font-semibold text-black">Brand guideline files</h3>
            <ul className="mt-4 flex flex-wrap gap-2">
              {guidelines.filter((g) => g.downloadable).map((g) => (
                <li key={g.id}><DownloadLink href={downloadHref(g)} label={`Download ${g.title}, ${g.format}`}>{g.title} ({g.format}, {kb(g.bytes)})</DownloadLink></li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </section>
  );
}

function Guidelines() {
  return (
    <section id="brand-guidelines" aria-labelledby="brand-guidelines-title" className={SECTION}>
      <div className={WRAP}>
        <SectionHead id="brand-guidelines" eyebrow="Brand guidelines" title={<>Five colours, one <Mark>logo</Mark>, a few rules.</>} />
        <h3 className="mt-14 text-[20px] font-semibold text-black">Colours</h3>
        <ul className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {PALETTE.map((s) => (
            <li key={s.hex} className="overflow-hidden rounded-2xl border border-black/10">
              <div className={cx("flex h-36 items-end p-4 text-[15px] font-semibold", s.ink === "light" ? "text-cream" : "text-black")} style={{ background: s.hex }}>{s.name}</div>
              <div className="space-y-2 p-4 text-sm">
                <div className="flex items-center justify-between gap-2"><span className="font-mono text-black">{s.hex}</span><CopyButton text={s.hex} label={`${s.name} hex code`} /></div>
                <p className="text-xs text-cream-muted">RGB {s.rgb}</p>
                <p className="leading-6 text-cream-muted">{s.use}</p>
              </div>
            </li>
          ))}
        </ul>
        <div className="mt-16 grid gap-12 lg:grid-cols-2">
          <div>
            <h3 className="text-[20px] font-semibold text-black">Logo versions</h3>
            <ul className="mt-5 space-y-3 text-[16px] leading-7 text-black/85">{LOGO_VERSIONS.map((l) => <li key={l} className="relative pl-6 before:absolute before:left-1 before:top-[0.7em] before:size-1.5 before:rounded-full before:bg-olive">{l}</li>)}</ul>
            <h3 className="mt-10 text-[20px] font-semibold text-black">Clear space, size and backgrounds</h3>
            <dl className="mt-5 space-y-4 text-[16px] leading-7">
              {([["Clear space", LOGO_RULES.clearSpace], ["Minimum size", LOGO_RULES.minimumSize], ["Backgrounds", LOGO_RULES.backgrounds]] as const).map(([k, v]) => (
                <div key={k}><dt className="font-semibold text-black">{k}</dt><dd className="text-black/80">{v}</dd></div>
              ))}
            </dl>
          </div>
          <div>
            <h3 className="text-[20px] font-semibold text-black">Please don&apos;t</h3>
            <ul className="mt-5 divide-y divide-black/10 rounded-2xl border border-black/10">
              {LOGO_DONTS.map((d) => <li key={d} className="px-5 py-3.5 text-[15px] leading-6 text-black/85">{d}</li>)}
            </ul>
            <h3 className="mt-10 text-[20px] font-semibold text-black">Typography</h3>
            <ul className="mt-5 space-y-4">
              {TYPOGRAPHY.map((t) => (
                <li key={t.name} className="rounded-2xl bg-cream p-5">
                  <p className={cx("text-[28px] font-bold text-black", t.name === "Outfit" ? "display" : "font-sans")}>{t.name}</p>
                  <p className="mt-1 text-sm leading-6 text-cream-muted">{t.use}</p>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}

function Screenshots({ shots }: { shots: Item[] }) {
  return (
    <section id="screenshots" aria-labelledby="screenshots-title" className={SECTION}>
      <div className={WRAP}>
        <SectionHead id="screenshots" eyebrow="Product screenshots" title={<>The real product, <Mark>screen by screen.</Mark></>} line="Each image is a real UAEGTM screen showing synthetic demonstration data: no real people, businesses or contact details." />
        <ul className="mt-14 grid gap-x-6 gap-y-14 md:grid-cols-2">
          {shots.map((s, n) => (
            <li key={s.id} className={cx(n % 3 === 0 && "md:col-span-2")}>
              <figure>
                <a href={fullSrc(s)} target="_blank" rel="noopener" className="group relative block overflow-hidden rounded-2xl border border-black/10 bg-white shadow-[0_20px_40px_-30px_rgb(48_52_45/0.45)]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={viewSrc(s)} alt={s.alt} width={s.width ?? undefined} height={s.height ?? undefined} loading={n < 2 ? "eager" : "lazy"} decoding="async" className="w-full transition-transform duration-500 group-hover:scale-[1.01]" />
                  <span className="absolute right-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-black/70 px-3 py-1.5 text-xs font-semibold text-cream opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100"><Maximize2 size={13} aria-hidden />Full size<span className="sr-only">: {s.title}, opens in a new tab</span></span>
                </a>
                <figcaption className="mt-5 flex flex-wrap items-start justify-between gap-4">
                  <div className="max-w-[40rem]">
                    {s.category && <p className="text-[13px] font-semibold text-olive">{s.category}</p>}
                    <h3 className="mt-1 text-[18px] font-semibold text-black">{s.title}</h3>
                    {s.description && <p className="mt-1.5 text-[15px] leading-6 text-cream-muted">{s.description}</p>}
                    {s.caption && <p className="mt-1.5 text-xs text-cream-muted">{s.caption}</p>}
                  </div>
                  {s.downloadable && <DownloadLink href={downloadHref(s)} label={`Download ${s.title} screenshot, ${s.format}${dims(s) ? `, ${dims(s)} pixels` : ""}`}>{s.format} {dims(s)}</DownloadLink>}
                </figcaption>
              </figure>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function Videos({ videos }: { videos: Item[] }) {
  return (
    <section id="videos" aria-labelledby="videos-title" className={SECTION}>
      <div className={WRAP}>
        <SectionHead id="videos" eyebrow="Product videos" title={<>See UAEGTM <Mark>in motion.</Mark></>} />
        <ul className="mt-14 grid gap-10 md:grid-cols-2">
          {videos.map((v) => {
            const ext = v.externalUrl ? videoOf(v.externalUrl) : null;
            return (
              <li key={v.id}>
                {ext ? (
                  <VideoEmbed provider={ext.provider} id={ext.id} caption={v.title} />
                ) : (
                  <figure className="mt-10">
                    <video controls preload="none" poster={v.thumbKey ? `/press/files/${v.id}?thumb=1&v=${v.version}` : undefined} className="aspect-video w-full rounded-[14px] bg-olive" aria-label={v.title}>
                      <source src={`/press/files/${v.id}?v=${v.version}`} type={v.contentType} />
                    </video>
                  </figure>
                )}
                <div className="mt-4 flex flex-wrap items-start justify-between gap-3">
                  <div className="max-w-[34rem]">
                    <h3 className="text-[18px] font-semibold text-black">{v.title}</h3>
                    <p className="mt-1 text-sm text-cream-muted">{[durationText(v.durationSeconds), v.format].filter(Boolean).join(", ")}</p>
                    {v.description && <p className="mt-2 text-[15px] leading-6 text-cream-muted">{v.description}</p>}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {ext && <a href={v.externalUrl!} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-full border border-black/15 bg-white px-3 py-1.5 text-[13px] font-semibold text-black hover:border-olive hover:text-olive"><Play size={14} aria-hidden />Watch on {v.format}<span className="sr-only"> (opens in a new tab)</span></a>}
                    {!ext && v.downloadable && <DownloadLink href={downloadHref(v)} label={`Download ${v.title}, ${v.format}, ${kb(v.bytes)}`}>{v.format} {kb(v.bytes)}</DownloadLink>}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

function Facts({ facts, availability, contactEmail }: { facts: Kit["facts"]; availability: string; contactEmail: string }) {
  const rows = [...facts.filter((f) => f.kind === "fact").map((f) => ({ label: f.label, value: f.value, href: f.href })), { label: "Availability", value: availability, href: null }, { label: "Press contact", value: contactEmail, href: `mailto:${contactEmail}` }];
  const social = facts.filter((f) => f.kind === "social");
  return (
    <section id="facts" aria-labelledby="facts-title" className={SECTION}>
      <div className={cx(WRAP, "grid gap-12 lg:grid-cols-[1fr_1.4fr]")}>
        <div>
          <SectionHead id="facts" eyebrow="Company facts" title={<>The facts, <Mark>at a glance.</Mark></>} line="Each fact is checked against the product as it works today. Anything we haven't verified isn't listed." />
        </div>
        <div>
          <dl className="divide-y divide-black/10 rounded-3xl border border-black/10 bg-white">
            {rows.map((r) => (
              <div key={r.label} className="grid items-start gap-2 px-6 py-5 sm:grid-cols-[170px_1fr_auto] sm:gap-6">
                <dt className="text-sm font-semibold text-cream-muted">{r.label}</dt>
                <dd className="text-[16px] leading-7 text-black">{r.href ? <a href={r.href} className="underline decoration-olive/40 underline-offset-4 hover:decoration-olive">{r.value}</a> : r.value}</dd>
                <dd><CopyButton text={r.value} label={r.label.toLowerCase()} /></dd>
              </div>
            ))}
          </dl>
          {social.length > 0 && (
            <div className="mt-6">
              <h3 className="text-[15px] font-semibold text-black">Official profiles</h3>
              <ul className="mt-3 flex flex-wrap gap-2">
                {social.map((s) => <li key={s.id}><a href={s.href!} target="_blank" rel="noopener noreferrer me" className="inline-flex items-center gap-1.5 rounded-full border border-black/15 bg-white px-3 py-1.5 text-[13px] font-semibold text-black hover:border-olive hover:text-olive">{s.label}: {s.value}<ExternalLink size={13} aria-hidden /><span className="sr-only"> (opens in a new tab)</span></a></li>)}
              </ul>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

function Products({ products }: { products: Kit["products"] }) {
  return (
    <section id="product" aria-labelledby="product-title" className={SECTION}>
      <div className={WRAP}>
        <SectionHead id="product" eyebrow="Product information" title={<>What the <Mark>platform</Mark> does.</>} line="The parts of UAEGTM customers use today, described plainly." />
        <ul className="mt-14 divide-y divide-black/10 border-y border-black/10">
          {products.map((p) => (
            <li key={p.id} className="grid gap-6 py-10 md:grid-cols-[1fr_1fr] md:gap-12">
              <div className="max-w-[34rem]">
                <h3 className="text-[24px] font-semibold tracking-tight text-black">{p.name}</h3>
                <p className="mt-3 text-[16px] leading-7 text-black/85">{p.summary}</p>
                {p.helps && <p className="mt-3 text-[15px] leading-7 text-cream-muted"><span className="font-semibold text-black">Helps customers: </span>{p.helps}</p>}
                {p.href && <a href={p.href} className="mt-5 inline-flex items-center gap-1.5 border-b-2 border-olive pb-0.5 text-sm font-semibold text-black">More about {p.name}</a>}
              </div>
              {p.screenshot && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={viewSrc(p.screenshot)} alt={p.screenshot.alt} width={1440} height={900} loading="lazy" decoding="async" className="w-full rounded-xl border border-black/10" />
              )}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function Results({ cases }: { cases: Kit["cases"] }) {
  return (
    <section id="results" aria-labelledby="results-title" className={SECTION}>
      <div className={WRAP}>
        <SectionHead id="results" eyebrow="Results & case studies" title={<>Results, with <Mark>their source.</Mark></>} />
        <ul className="mt-14 grid gap-6 md:grid-cols-2">
          {cases.map((c) => (
            <li key={c.id} className="flex flex-col rounded-3xl border border-black/10 bg-white p-7">
              {c.image && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={`/press/files/${c.image.id}?v=${c.image.version}`} alt={c.image.alt || ""} loading="lazy" className="mb-6 w-full rounded-xl border border-black/10" />
              )}
              <p className={cx("w-fit rounded-full px-2.5 py-0.5 text-xs font-semibold", c.attribution === "company" ? "bg-sage text-olive-dark" : "bg-cream text-black")}>{c.attribution === "company" ? "Measured by UAEGTM" : "Reported by the customer"}</p>
              <h3 className="mt-4 text-[20px] font-semibold text-black">{c.title}</h3>
              {c.organisation && <p className="mt-1 text-sm font-medium text-cream-muted">{c.organisation}</p>}
              {c.metric && <p className="display mt-5 text-[32px] text-olive">{c.metric}</p>}
              {c.period && <p className="text-sm text-cream-muted">{c.period}</p>}
              <p className="mt-4 text-[15px] leading-7 text-black/85">{c.description}</p>
              <p className="mt-4 text-xs text-cream-muted">Source: {c.source}</p>
              {c.link && <a href={c.link} className="mt-4 text-sm font-semibold text-olive underline underline-offset-4">Read the full case study</a>}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function Usage({ text }: { text: string }) {
  return (
    <section id="usage" aria-labelledby="usage-title" className={SECTION}>
      <div className={cx(WRAP, "grid gap-12 lg:grid-cols-[1fr_1.4fr]")}>
        <SectionHead id="usage" eyebrow="Using these assets" title={<>How to use <Mark>these files.</Mark></>} />
        <div className="max-w-[44rem]"><ArticleBody blocks={parse(text)} /></div>
      </div>
    </section>
  );
}

const PATHWAYS = ["Press enquiry", "Media coverage", "Interview request", "Product demonstration", "Brand asset request", "Company information", "Partnership enquiry"];

function Contact({ contactEmail, hasPackage }: { contactEmail: string; hasPackage: boolean }) {
  return (
    <section id="contact" aria-labelledby="contact-title" className="scroll-mt-[150px] bg-black py-20 text-cream md:py-28">
      <div className={cx(WRAP, "grid gap-12 lg:grid-cols-[1.2fr_1fr]")}>
        <div>
          <Eyebrow dark>Media contact</Eyebrow>
          <h2 id="contact-title" className="display mt-5 text-[36px] text-cream md:text-[52px]">Writing about UAEGTM? <Mark dark>Let&apos;s talk.</Mark></h2>
          <p className="mt-5 max-w-[34rem] text-[17px] leading-8 text-cream/80">Need additional information, product screenshots or a conversation with the UAEGTM team? Get in touch and tell us what you&apos;re working on.</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <a href={`mailto:${contactEmail}?subject=${encodeURIComponent("Press enquiry")}`} className="pill pill-olive"><Mail size={17} aria-hidden />Email {contactEmail}</a>
            <a href="/contact" className="pill border border-cream/30 text-cream hover:bg-cream/10">Use the contact form</a>
            {hasPackage && <a href="/press/download" download className="pill border border-cream/30 text-cream hover:bg-cream/10"><Download size={17} aria-hidden />Download press kit</a>}
          </div>
        </div>
        <div>
          <h3 className="text-[15px] font-semibold text-cream">What can we help with?</h3>
          <ul className="mt-4 grid gap-2 sm:grid-cols-2">
            {PATHWAYS.map((p) => (
              <li key={p}><a href={`mailto:${contactEmail}?subject=${encodeURIComponent(p)}`} className="flex items-center justify-between gap-3 rounded-2xl border border-cream/15 px-4 py-3 text-[15px] font-medium text-cream hover:border-sage hover:bg-cream/5">{p}<Mail size={15} aria-hidden className="text-sage" /></a></li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

/** Which sections have something to show, in page order. */
export function pressSections(kit: Kit) {
  return [
    { id: "about", label: "About UAEGTM", show: !!(kit.texts.one_line || kit.texts.short || kit.texts.full) },
    { id: "brand-assets", label: "Brand assets", show: kit.brand.length > 0 || kit.guidelines.length > 0 },
    { id: "brand-guidelines", label: "Brand guidelines", show: true },
    { id: "screenshots", label: "Product screenshots", show: kit.screenshots.length > 0 },
    { id: "videos", label: "Product videos", show: kit.videos.length > 0 },
    { id: "facts", label: "Company facts", show: true },
    { id: "product", label: "Product information", show: kit.products.length > 0 },
    { id: "results", label: "Results & case studies", show: kit.cases.length > 0 },
    { id: "usage", label: "Usage", show: !!kit.texts.usage },
    { id: "contact", label: "Media contact", show: true },
  ].filter((s) => s.show);
}

export function PressPage({ kit, availability, contactEmail }: PressProps) {
  const sections = pressSections(kit);
  return (
    <>
      <Hero kit={kit} />
      <SectionBar sections={sections.map(({ id, label }) => ({ id, label }))} />
      {sections.filter((s) => s.id !== "contact").map((s, i) => (
        <div key={s.id} className={i % 2 === 0 ? "bg-white" : undefined}>
          {s.id === "about" && <About texts={kit.texts} />}
          {s.id === "brand-assets" && <BrandAssets brand={kit.brand} guidelines={kit.guidelines} />}
          {s.id === "brand-guidelines" && <Guidelines />}
          {s.id === "screenshots" && <Screenshots shots={kit.screenshots} />}
          {s.id === "videos" && <Videos videos={kit.videos} />}
          {s.id === "facts" && <Facts facts={kit.facts} availability={availability} contactEmail={contactEmail} />}
          {s.id === "product" && <Products products={kit.products} />}
          {s.id === "results" && <Results cases={kit.cases} />}
          {s.id === "usage" && <Usage text={kit.texts.usage!} />}
        </div>
      ))}
      <Contact contactEmail={contactEmail} hasPackage={!!kit.package} />
    </>
  );
}
