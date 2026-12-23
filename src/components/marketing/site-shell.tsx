// Website frame (C-105): font, skip link, header navigation and footer shared by the homepage and every landing
// page. Menus come from the site map: a built page links to itself, an unbuilt one to the matching app search.
import type { ReactNode } from "react";
import { outfit, plexArabic } from "@/app/fonts";
import { cx, Logo } from "@/components/ui";
import { Building2, Layers, Mail, Store, UserRound } from "lucide-react";
import { INDUSTRY_PAGES, LOCATION_PAGES, MEGA_INDUSTRIES, MEGA_PROFESSIONALS, PRODUCT_PAGES, pageFor } from "@/lib/marketing/site-map";
import { WRAP } from "./kit";
import { SiteHeader, type Mega, type NavLink } from "./site-header";

const DB_ICON = { b2b: <Layers size={16} />, companies: <Building2 size={16} />, local: <Store size={16} />, people: <UserRound size={16} /> } as const;
/** Menu wording where the brief names a role differently from its page title. */
const MENU_LABEL: Record<string, string> = { owners: "Business Owners" };

export function SiteShell({ app, contactEmail, home = false, children }: { app: string; contactEmail: string; home?: boolean; children: ReactNode }) {
  const signIn = `${app}/sign-in`;
  const signUp = `${app}/sign-up`;
  const mail = `mailto:${contactEmail}`;
  const href = (path: string, q: Record<string, string> = {}) => `${app}${path}${Object.keys(q).length ? `?${new URLSearchParams(q)}` : ""}`;
  // Homepage sections: same page on the homepage, the homepage section anywhere else.
  const at = (id: string) => (home ? `#${id}` : `/#${id}`);

  const mega: Mega = {
    intro: { title: "UAE Business Intelligence Platform", line: "Companies, local businesses and the decision-makers behind them, across all seven emirates. Search and preview free.", cta: { label: "Explore the Platform", href: "/uae-b2b-database" } },
    columns: [
      {
        key: "databases", title: "Databases",
        items: [
          ...PRODUCT_PAGES.map((p) => ({ label: p.label, href: p.path, hint: p.hint, icon: DB_ICON[p.key as keyof typeof DB_ICON] })),
          // Held until legal review L3 (C-105): named, never linked.
          { label: "Business Email Database", href: "", hint: "Its own page is on the way", icon: <Mail size={16} />, soon: true },
        ],
      },
      { key: "industries", title: "Industries", prefix: "/industries", items: MEGA_INDUSTRIES.map((k) => ({ label: pageFor(k).label, href: pageFor(k).path })), all: { label: "View all industries", href: "/industries" } },
      { key: "professionals", title: "Professionals", prefix: "/professionals", items: MEGA_PROFESSIONALS.map((k) => ({ label: MENU_LABEL[k] ?? pageFor(k).label, href: pageFor(k).path })), all: { label: "View all professionals", href: "/professionals" } },
      { key: "locations", title: "Locations", prefix: "/uae", items: LOCATION_PAGES.map((p) => ({ label: p.label, href: p.path })), all: { label: "Explore all locations", href: "/uae" } },
    ],
    // Habibi lives on the app home; signed-out visitors are taken to sign-in first.
    banner: { title: "Not sure where to start?", line: "Tell us your target market and we'll guide you to the right database, filters and workflow.", cta: { label: "Try Habibi", href: href("/app") } },
  };
  const resources: NavLink[] = [
    { label: "How it works", href: at("how"), hint: "Five steps, from search to list" },
    { label: "Use cases", href: at("teams"), hint: "Who UAEGTM is built for" },
    { label: "FAQ", href: at("faq"), hint: "Data, credits and previews" },
    { label: "Contact", href: mail, hint: contactEmail },
  ];

  return (
    <div className={cx(outfit.variable, plexArabic.variable, "site flex flex-1 flex-col bg-cream text-black")}>
      <a href="#main" className="sr-only z-50 rounded bg-white px-3 py-2 text-sm focus:not-sr-only focus:fixed focus:left-3 focus:top-3">Skip to content</a>
      <SiteHeader mega={mega} resources={resources} extra={[{ label: "Pricing", href: at("pricing") }]} signIn={signIn} cta={{ label: "Get started", href: signUp }} homeHref={home ? "#top" : "/"} />
      <main id="main" className="flex-1">{children}</main>
      <footer className="border-t border-white/10 bg-black text-cream">
        <div className={cx(WRAP, "grid gap-10 py-16 sm:grid-cols-3 lg:grid-cols-[minmax(0,3fr)_repeat(5,minmax(0,1.6fr))]")}>
          <div className="sm:col-span-3 lg:col-span-1">
            <Logo size={20} tone="dark" />
            <p className="mt-4 max-w-[18rem] text-sm leading-6 text-cream/70">UAE business intelligence: companies, local businesses and decision-makers across the seven emirates.</p>
          </div>
          <FooterCol title="Platform" links={[...PRODUCT_PAGES.map((p): [string, string] => [p.label, p.path]), ["Opportunity Finder", href("/app/opportunities")]]} />
          <FooterCol title="Industries" links={INDUSTRY_PAGES.slice(0, 6).map((p): [string, string] => [p.label, p.path])} />
          <FooterCol title="Locations" links={LOCATION_PAGES.map((p): [string, string] => [p.label, p.path])} />
          <FooterCol title="Resources" links={[["How it works", at("how")], ["Use cases", at("teams")], ["FAQ", at("faq")], ["Pricing", at("pricing")]]} />
          <FooterCol title="Company" links={[["Contact", mail], ["Log in", signIn], ["Create account", signUp], ["Privacy requests", mail]]} />
        </div>
        <div className="border-t border-white/10">
          <div className={cx(WRAP, "flex flex-col gap-2 py-6 text-xs text-cream/70 sm:flex-row sm:items-center sm:justify-between")}>
            <p>© {new Date().getUTCFullYear()} UAEGTM. All rights reserved.</p>
            <p>Privacy and data removal requests: <a href={mail} className="text-cream underline underline-offset-4">{contactEmail}</a></p>
          </div>
        </div>
      </footer>
    </div>
  );
}

function FooterCol({ title, links }: { title: string; links: [string, string][] }) {
  return (
    <nav aria-label={title}>
      <h2 className="text-xs font-semibold uppercase tracking-[0.16em] text-cream/70">{title}</h2>
      <ul className="mt-4 space-y-2.5">
        {links.map(([l, h]) => (
          <li key={l}><a href={h} className="text-sm text-cream hover:text-sage">{l}</a></li>
        ))}
      </ul>
    </nav>
  );
}
