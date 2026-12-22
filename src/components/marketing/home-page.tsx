// Public homepage (C-97). Server component: content from src/lib/marketing/home.ts, previews from
// ./mocks (fictional, labelled), links only to sections of this page or real app routes.

import { ArrowRight, Building2, Check, Compass, MapPin, Store, UserRound } from "lucide-react";
import type { ReactNode } from "react";
import { buttonClass, cx, Logo } from "@/components/ui";
import { CAPABILITIES, EMIRATES, faqs, INDUSTRIES, PACKS, ROLES, STEPS, USE_CASES } from "@/lib/marketing/home";
import { CompaniesMock, HeroProduct, ListsMock, LocalMock, PeopleMock } from "./mocks";
import { SearchDemo } from "./search-demo";
import { SiteHeader, type NavGroup } from "./site-header";

const WRAP = "mx-auto w-full max-w-[1200px] px-5 md:px-8";
const H2 = "text-[32px] font-semibold leading-[1.12] tracking-[-0.02em] text-ink md:text-[40px]";
const LEAD = "text-lg leading-8 text-muted";
const aed = (n: number) => `AED ${n.toLocaleString("en-US")}`;
const num = (n: number) => n.toLocaleString("en-US");

function TextLink({ href, children, tone = "green" }: { href: string; children: ReactNode; tone?: "green" | "light" }) {
  return (
    <a href={href} className={cx("group inline-flex items-center gap-1.5 text-sm font-medium", tone === "green" ? "text-brand-green hover:text-brand-green-hover" : "text-white underline-offset-4 hover:underline")}>
      {children}
      <ArrowRight size={15} aria-hidden className="transition-transform group-hover:translate-x-0.5" />
    </a>
  );
}

export function HomePage({ app, contactEmail }: { app: string; contactEmail: string }) {
  const signIn = `${app}/sign-in`;
  const companies = (q: Record<string, string>) => `${app}/app/companies?${new URLSearchParams(q)}`;
  const people = (q: Record<string, string>) => `${app}/app/people?${new URLSearchParams(q)}`;
  const local = (q: Record<string, string>) => `${app}/app/search?${new URLSearchParams(q)}`;
  const mail = `mailto:${contactEmail}`;

  const groups: NavGroup[] = [
    {
      label: "Platform",
      links: [
        { label: "B2B Database", href: "#b2b", hint: "Companies and the people who work there" },
        { label: "Company Database", href: "#b2b", hint: "Industry, size, emirate and channels on file" },
        { label: "Local Business Database", href: "#local", hint: "Businesses by category, emirate and area" },
        { label: "Decision-Maker Database", href: "#decision-makers", hint: "Professionals by title and seniority" },
      ],
      all: { label: "How UAEGTM works", href: "#how-it-works" },
    },
    { label: "Industries", links: INDUSTRIES.slice(0, 8).map((i) => ({ label: i.name, href: companies({ q: i.query }) })), all: { label: "All industries", href: "#industries" } },
    { label: "Professionals", links: ROLES.slice(0, 7).map((r) => ({ label: r.name, href: people({ title: r.titles.join(",") }) })), all: { label: "All roles", href: "#decision-makers" } },
    { label: "Locations", links: EMIRATES.map((e) => ({ label: e.name, href: companies({ emirate: e.code }) })), all: { label: "The seven emirates", href: "#emirates" } },
    { label: "Resources", links: [{ label: "Use cases", href: "#use-cases", hint: "Who UAEGTM is built for" }, { label: "FAQ", href: "#faq", hint: "How data, credits and lists work" }, { label: "Contact", href: mail, hint: contactEmail }] },
  ];

  return (
    <>
      <a href="#main" className="sr-only z-50 rounded bg-white px-3 py-2 text-sm focus:not-sr-only focus:fixed focus:left-3 focus:top-3">Skip to content</a>
      <SiteHeader groups={groups} extra={[{ label: "Pricing", href: "#pricing" }]} signIn={signIn} cta={{ label: "Explore Database", href: signIn }} />
      <main id="main" className="flex-1">
        {/* Hero */}
        <section id="top" className="relative overflow-hidden border-b border-line">
          <div aria-hidden className="absolute inset-y-0 right-0 hidden w-[44%] bg-surface lg:block" />
          <div className={cx(WRAP, "relative grid gap-12 pb-20 pt-14 md:pt-20 lg:grid-cols-2 lg:items-center lg:gap-12 lg:pb-24 xl:grid-cols-[minmax(0,11fr)_minmax(0,13fr)]")}>
            <div>
              <p className="text-xs font-semibold tracking-[0.14em] text-brand-green">UAE BUSINESS INTELLIGENCE PLATFORM</p>
              <h1 className="mt-5 text-[36px] font-semibold leading-[1.08] tracking-[-0.025em] text-ink sm:text-5xl lg:text-[44px] xl:text-[50px]">
                <span className="block">Find <span className="whitespace-nowrap text-brand-green">UAE Businesses.</span></span>
                <span className="block">Discover <span className="whitespace-nowrap text-brand-green">Decision-Makers.</span></span>
                <span className="block">Build Your Pipeline.</span>
              </h1>
              <p className={cx(LEAD, "mt-6 max-w-[34rem]")}>Discover companies, local businesses and business professionals across the UAE. Build targeted prospect lists using business intelligence designed for modern sales and marketing teams.</p>
              <div className="mt-8 flex flex-wrap gap-3">
                <a href={signIn} className={buttonClass({ className: "h-12 px-6 text-base" })}>
                  Explore Database
                  <ArrowRight size={18} aria-hidden />
                </a>
                <a href="#how-it-works" className={buttonClass({ variant: "secondary", className: "h-12 px-6 text-base" })}>
                  See How It Works
                </a>
              </div>
              <p className="mt-6 flex items-center gap-2 text-sm text-muted">
                <span aria-hidden className="flex h-4 w-1 flex-col overflow-hidden rounded-full"><i className="flex-1 bg-brand-red" /><i className="flex-1 bg-brand-green" /></span>
                One platform. Multiple ways to discover UAE business opportunities.
              </p>
            </div>
            <div className="hero-rise">
              <HeroProduct />
            </div>
          </div>
        </section>

        {/* Value strip */}
        <section aria-label="What UAEGTM covers" className="border-b border-line">
          <ul className={cx(WRAP, "grid grid-cols-2 gap-x-6 gap-y-5 py-8 sm:grid-cols-3 lg:grid-cols-5")}>
            {[
              [Compass, "UAE-focused business intelligence"],
              [Building2, "Company discovery"],
              [Store, "Local business discovery"],
              [UserRound, "Decision-maker targeting"],
              [MapPin, "Location-based prospecting"],
            ].map(([Glyph, label]) => {
              const G = Glyph as typeof Compass;
              return (
                <li key={label as string} className="flex items-center gap-3 text-sm font-medium text-ink">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded bg-brand-green-tint text-forest"><G size={16} aria-hidden /></span>
                  {label as string}
                </li>
              );
            })}
          </ul>
        </section>

        {/* Product discovery */}
        <section aria-labelledby="discover-title" className="py-24 md:py-28">
          <div className={cx(WRAP, "grid gap-6 lg:grid-cols-2 lg:items-end")}>
            <h2 id="discover-title" className={cx(H2, "max-w-[18ch]")}>Everything You Need to Find Your Next Business Opportunity</h2>
            <p className={cx(LEAD, "max-w-[30rem] lg:justify-self-end")}>Explore UAE companies, local businesses and relevant professionals from one platform.</p>
          </div>
          <div className={cx(WRAP, "mt-20 space-y-24 md:space-y-32")}>
            <Showcase id="b2b" product="B2B Database" title="Find Companies. Reach the Right People." mock={<CompaniesMock />} cta={{ label: "Explore B2B Database", href: `${app}/app/companies` }}
              points={["Filter by industry, emirate, company size and founding year", "See the website and the contact channels on file for each company", "Open a company to see the people who work there"]}>
              Explore UAE company profiles and discover relevant business contacts using available company and professional attributes.
            </Showcase>
            <Showcase id="local" reverse product="Local Business Intelligence" title="Discover Local Businesses Across the UAE." mock={<LocalMock />} cta={{ label: "Explore Local Businesses", href: `${app}/app/search` }}
              points={["Search by category, emirate, area and keywords", "Filter by the channels a business has, or doesn't have, such as a website or WhatsApp", "Ratings and review counts where the source states them"]}>
              Find businesses by category, emirate, area and available online contact channels.
            </Showcase>
            <Showcase id="professionals" product="Decision-Maker Discovery" title="Find the Professionals Behind the Businesses." mock={<PeopleMock rows={4} />} cta={{ label: "Explore Decision-Makers", href: `${app}/app/people` }}
              points={["Match job titles such as CEO, Founder, CFO or Managing Director", "Narrow by seniority, function, industry and emirate", "Contact details stay hidden until you reveal them"]}>
              Discover relevant professionals and business decision-makers using supported job-title and company attributes.
            </Showcase>
          </div>
        </section>

        {/* Search demonstration */}
        <section aria-labelledby="demo-title" className="border-y border-line bg-surface py-24 md:py-28">
          <div className={WRAP}>
            <div className="max-w-[40rem]">
              <h2 id="demo-title" className={H2}>Your Next Customer Could Be One Search Away.</h2>
              <p className={cx(LEAD, "mt-4")}>Pick a location, industry and the kind of record you need. The sample below shows how results look; the button opens the same search in UAEGTM.</p>
            </div>
            <div className="mt-10">
              <SearchDemo appBase={app} />
            </div>
          </div>
        </section>

        {/* Industries */}
        <section id="industries" aria-labelledby="industries-title" className="scroll-mt-20 py-24 md:py-28">
          <div className={cx(WRAP, "grid gap-12 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)]")}>
            <div className="lg:sticky lg:top-28 lg:self-start">
              <h2 id="industries-title" className={H2}>Explore Businesses Across Key UAE Industries</h2>
              <p className={cx(LEAD, "mt-4")}>Start from the sector you sell into, then narrow by emirate, company size and role.</p>
            </div>
            <ul className="grid border-t border-line sm:grid-cols-2 sm:gap-x-10">
              {INDUSTRIES.map((i) => (
                <li key={i.name} className="border-b border-line">
                  <a href={companies({ q: i.query })} className="group flex items-start justify-between gap-4 py-5">
                    <span>
                      <span className="block text-lg font-medium text-ink group-hover:text-brand-green">{i.name}</span>
                      <span className="mt-1 block text-sm leading-6 text-muted">{i.line}</span>
                    </span>
                    <ArrowRight size={18} aria-hidden className="mt-1 shrink-0 text-muted transition group-hover:translate-x-0.5 group-hover:text-brand-green" />
                    <span className="sr-only">Explore {i.name.toLowerCase()} companies</span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Emirates */}
        <section id="emirates" aria-labelledby="emirates-title" className="scroll-mt-16 bg-ink py-24 text-white md:py-28">
          <div className={WRAP}>
            <div className="grid gap-6 lg:grid-cols-2 lg:items-end">
              <h2 id="emirates-title" className="max-w-[20ch] text-[32px] font-semibold leading-[1.12] tracking-[-0.02em] md:text-[40px]">Explore Business Opportunities Across the Seven Emirates</h2>
              <p className="max-w-[30rem] text-lg leading-8 text-white/70 lg:justify-self-end">Every search can be limited to one emirate or several. Local business searches go further, down to areas within each emirate.</p>
            </div>
            <div aria-hidden className="relative mt-14 hidden lg:block">
              <div className="absolute left-0 right-0 top-[5px] h-px bg-white/20" />
              <ol className="relative grid grid-cols-7">
                {EMIRATES.map((e) => (
                  <li key={e.code} className="flex flex-col items-start gap-3">
                    <span className="size-[11px] rounded-full border-2 border-ink bg-white outline outline-1 outline-white/40" />
                    <span className="text-xs text-white/70">{e.name}</span>
                  </li>
                ))}
              </ol>
              <p className="mt-3 text-xs text-white/70">West to east along the coast</p>
            </div>
            <ul className="mt-12 grid gap-px overflow-hidden rounded-md border border-white/10 bg-white/10 sm:grid-cols-2 lg:mt-10 lg:grid-cols-4">
              {EMIRATES.map((e) => (
                <li key={e.code} className="flex flex-col bg-ink p-6">
                  <h3 className="text-xl font-semibold">{e.name}</h3>
                  <p className="mt-2 flex-1 text-sm leading-6 text-white/65">{e.line}</p>
                  <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2">
                    <TextLink tone="light" href={companies({ emirate: e.code })}>Companies<span className="sr-only"> in {e.name}</span></TextLink>
                    <TextLink tone="light" href={local({ emirate: e.code })}>Local businesses<span className="sr-only"> in {e.name}</span></TextLink>
                  </div>
                </li>
              ))}
              <li className="flex flex-col justify-center bg-forest p-6">
                <p className="text-sm leading-6 text-white/85">Searching the whole country? Leave the emirate open and filter by everything else.</p>
                <div className="mt-4"><TextLink tone="light" href={signIn}>Explore Database</TextLink></div>
              </li>
            </ul>
          </div>
        </section>

        {/* Decision-makers */}
        <section id="decision-makers" aria-labelledby="dm-title" className="scroll-mt-16 py-24 md:py-28">
          <div className={cx(WRAP, "grid gap-14 lg:grid-cols-2 lg:items-center")}>
            <div>
              <h2 id="dm-title" className={cx(H2, "max-w-[20ch]")}>Go Beyond Company Names. Find the People Who Make Decisions.</h2>
              <p className={cx(LEAD, "mt-4 max-w-[34rem]")}>Build more focused prospecting lists by exploring relevant business professionals and decision-makers. People searches match job titles, seniority and function.</p>
              <ul className="mt-8 flex flex-wrap gap-2" aria-label="Search by role">
                {ROLES.map((r) => (
                  <li key={r.name}>
                    <a href={people({ title: r.titles.join(",") })} className="inline-flex h-9 items-center rounded border border-line-strong px-3 text-sm text-ink transition-colors hover:border-brand-green hover:bg-mint hover:text-forest">
                      {r.name}
                    </a>
                  </li>
                ))}
              </ul>
              <div className="mt-8">
                <a href={`${app}/app/people`} className={buttonClass({ className: "h-11 px-5" })}>
                  Explore Professionals
                  <ArrowRight size={16} aria-hidden />
                </a>
              </div>
            </div>
            <PeopleMock />
          </div>
        </section>

        {/* How it works */}
        <section id="how-it-works" aria-labelledby="how-title" className="scroll-mt-16 border-y border-line bg-surface py-24 md:py-28">
          <div className={WRAP}>
            <h2 id="how-title" className={cx(H2, "max-w-[22ch]")}>From Discovery to Your Next Business Conversation.</h2>
            <ol className="relative mt-14 grid gap-10 lg:grid-cols-4 lg:gap-8">
              <span aria-hidden className="absolute left-0 right-0 top-[19px] hidden h-px bg-line-strong lg:block" />
              {STEPS.map((s, i) => (
                <li key={s.title} className="relative flex gap-5 lg:block">
                  <span className="relative z-10 flex size-10 shrink-0 items-center justify-center rounded-full border border-brand-green bg-white text-sm font-semibold text-brand-green">{String(i + 1).padStart(2, "0")}</span>
                  <div className="lg:mt-6">
                    <h3 className="text-lg font-semibold text-ink">{s.title}</h3>
                    <p className="mt-2 text-sm leading-6 text-muted">{s.line}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Use cases */}
        <section id="use-cases" aria-labelledby="use-title" className="scroll-mt-16 py-24 md:py-28">
          <div className={WRAP}>
            <h2 id="use-title" className={cx(H2, "max-w-[22ch]")}>Built for Teams That Need Better Business Intelligence.</h2>
            <ul className="mt-14 grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
              {USE_CASES.map((u) => (
                <li key={u.name} className="border-t-2 border-ink pt-5">
                  <h3 className="text-base font-semibold text-ink">{u.name}</h3>
                  <p className="mt-2 text-sm leading-6 text-muted">{u.line}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Capabilities */}
        <section aria-labelledby="cap-title" className="border-t border-line py-24 md:py-28">
          <div className={cx(WRAP, "grid gap-14 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:items-center")}>
            <div>
              <h2 id="cap-title" className={cx(H2, "max-w-[20ch]")}>The Tools to Build More Focused Prospect Lists.</h2>
              <ul className="mt-10 grid gap-x-8 gap-y-6 sm:grid-cols-2">
                {CAPABILITIES.map((c) => (
                  <li key={c.name} className="flex gap-3">
                    <Check size={18} aria-hidden className="mt-0.5 shrink-0 text-brand-green" />
                    <span>
                      <span className="block text-sm font-semibold text-ink">{c.name}</span>
                      <span className="mt-0.5 block text-sm leading-6 text-muted">{c.line}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
            <ListsMock />
          </div>
        </section>

        {/* Pricing */}
        <section id="pricing" aria-labelledby="pricing-title" className="scroll-mt-16 border-t border-line bg-surface py-24 md:py-28">
          <div className={WRAP}>
            <div className="grid gap-6 lg:grid-cols-2 lg:items-end">
              <h2 id="pricing-title" className={cx(H2, "max-w-[20ch]")}>Simple, Transparent Access to Business Intelligence.</h2>
              <p className={cx(LEAD, "max-w-[30rem] lg:justify-self-end")}>Buy credits once and use them as you go. Packages become available when UAEGTM opens; checkout isn&apos;t open yet.</p>
            </div>
            <ul className="mt-12 grid gap-px overflow-hidden rounded-md border border-line bg-line md:grid-cols-3">
              {PACKS.map((p) => (
                <li key={p.name} className={cx("relative flex flex-col bg-white p-8", "bestValue" in p && p.bestValue && "md:shadow-[inset_0_3px_0_var(--color-brand-green)]")}>
                  <div className="flex items-center justify-between">
                    <h3 className="text-base font-semibold text-ink">{p.name}</h3>
                    {"bestValue" in p && p.bestValue && <span className="rounded-sm bg-brand-green-tint px-2 py-0.5 text-xs font-medium text-forest">Best value</span>}
                  </div>
                  <p className="mt-6 text-[40px] font-semibold leading-none tracking-[-0.02em] text-ink">{aed(p.priceAed)}</p>
                  <p className="mt-3 text-sm font-medium text-ink">{num(p.credits)} credits</p>
                  <p className="mt-1 text-sm text-muted">{p.note}</p>
                </li>
              ))}
            </ul>
            <ul className="mt-8 grid gap-4 text-sm text-ink sm:grid-cols-3">
              {["One-time purchase", "No recurring subscription", "You see the credit cost before you confirm"].map((t) => (
                <li key={t} className="flex items-center gap-2"><Check size={16} aria-hidden className="text-brand-green" />{t}</li>
              ))}
            </ul>
            <p className="mt-8 text-sm text-muted">Questions about pricing or larger teams? <a href={mail} className="font-medium text-forest underline-offset-4 hover:underline">Email {contactEmail}</a></p>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" aria-labelledby="faq-title" className="scroll-mt-16 py-24 md:py-28">
          <div className={cx(WRAP, "grid gap-12 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)]")}>
            <div>
              <h2 id="faq-title" className={H2}>Questions, answered.</h2>
              <p className={cx(LEAD, "mt-4")}>Anything else? <a href={mail} className="font-medium text-brand-green underline-offset-4 hover:underline">{contactEmail}</a></p>
            </div>
            <div className="border-t border-line">
              {faqs(contactEmail).map((f) => (
                <details key={f.q} className="group border-b border-line">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-6 py-5 text-base font-medium text-ink hover:text-brand-green [&::-webkit-details-marker]:hidden">
                    {f.q}
                    <span aria-hidden className="relative size-4 shrink-0 text-muted">
                      <i className="absolute left-0 top-1/2 h-px w-4 bg-current" />
                      <i className="absolute left-1/2 top-0 h-4 w-px bg-current transition-transform group-open:scale-y-0" />
                    </span>
                  </summary>
                  <p className="max-w-[44rem] pb-6 text-sm leading-7 text-muted">{f.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* Final call to action */}
        <section aria-labelledby="final-title" className="bg-forest py-24 text-white md:py-28">
          <div className={cx(WRAP, "grid gap-10 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:items-end")}>
            <div>
              <h2 id="final-title" className="max-w-[18ch] text-[36px] font-semibold leading-[1.08] tracking-[-0.02em] md:text-[48px]">Your Next Business Opportunity Starts Here.</h2>
              <p className="mt-5 max-w-[34rem] text-lg leading-8 text-white/80">Discover companies, explore local businesses and build a more focused UAE prospecting pipeline with UAEGTM.</p>
            </div>
            <div className="flex flex-wrap gap-3 lg:justify-end">
              <a href={signIn} className="inline-flex h-12 items-center gap-2 rounded bg-white px-6 text-base font-medium text-forest transition-colors hover:bg-mint">
                Explore UAEGTM
                <ArrowRight size={18} aria-hidden />
              </a>
              <a href={mail} className="inline-flex h-12 items-center rounded border border-white/50 px-6 text-base font-medium text-white transition-colors hover:border-white hover:bg-white/10">
                Contact Sales
              </a>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-line bg-white">
        <div className={cx(WRAP, "grid gap-10 py-16 sm:grid-cols-2 lg:grid-cols-[minmax(0,4fr)_repeat(3,minmax(0,2fr))]")}>
          <div>
            <Logo size={20} />
            <p className="mt-4 max-w-[22rem] text-sm leading-6 text-muted">UAE business intelligence for sales, marketing and research teams: companies, local businesses and decision-makers across the seven emirates.</p>
          </div>
          <FooterCol title="Platform" links={[["B2B Database", "#b2b"], ["Company Database", "#b2b"], ["Local Business Database", "#local"], ["Decision-Maker Database", "#decision-makers"], ["Pricing", "#pricing"]]} />
          <FooterCol title="Explore" links={[["Industries", "#industries"], ["Professionals", "#decision-makers"], ["Locations", "#emirates"], ["Use cases", "#use-cases"]]} />
          <FooterCol title="Resources" links={[["How it works", "#how-it-works"], ["FAQ", "#faq"], ["Contact", mail], ["Sign in", signIn]]} />
        </div>
        <div className="border-t border-line">
          <div className={cx(WRAP, "flex flex-col gap-2 py-6 text-xs text-muted sm:flex-row sm:items-center sm:justify-between")}>
            <p>© {new Date().getUTCFullYear()} UAEGTM. All rights reserved.</p>
            <p>Privacy and data removal requests: <a href={mail} className="text-ink underline underline-offset-4">{contactEmail}</a></p>
          </div>
        </div>
      </footer>
    </>
  );
}

function Showcase({ id, product, title, children, points, mock, cta, reverse }: { id: string; product: string; title: string; children: ReactNode; points: string[]; mock: ReactNode; cta: { label: string; href: string }; reverse?: boolean }) {
  return (
    <article id={id} aria-labelledby={`${id}-title`} className="grid scroll-mt-24 gap-12 lg:grid-cols-2 lg:items-center lg:gap-20">
      <div className={cx(reverse && "lg:order-2")}>
        <p className="text-sm font-semibold text-brand-green">{product}</p>
        <h3 id={`${id}-title`} className="mt-3 max-w-[20ch] text-[28px] font-semibold leading-[1.15] tracking-[-0.015em] text-ink md:text-[32px]">{title}</h3>
        <p className={cx(LEAD, "mt-4 max-w-[32rem]")}>{children}</p>
        <ul className="mt-6 space-y-3">
          {points.map((p) => (
            <li key={p} className="flex gap-3 text-sm leading-6 text-ink"><Check size={16} aria-hidden className="mt-1 shrink-0 text-brand-green" />{p}</li>
          ))}
        </ul>
        <div className="mt-8"><TextLink href={cta.href}>{cta.label}</TextLink></div>
      </div>
      <div className={cx(reverse && "lg:order-1")}>{mock}</div>
    </article>
  );
}

function FooterCol({ title, links }: { title: string; links: [string, string][] }) {
  return (
    <nav aria-label={title}>
      <h2 className="text-sm font-semibold text-ink">{title}</h2>
      <ul className="mt-4 space-y-2.5">
        {links.map(([l, h]) => (
          <li key={l}><a href={h} className="text-sm text-muted hover:text-ink">{l}</a></li>
        ))}
      </ul>
    </nav>
  );
}
