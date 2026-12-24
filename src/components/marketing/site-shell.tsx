// Website frame (C-105): font, skip link, header navigation and footer shared by the homepage and every landing
// page. Menus come from the site map: a built page links to itself, an unbuilt one to the matching app search.
import type { ReactNode } from "react";
import { outfit, plexArabic } from "@/app/fonts";
import { cx, Logo } from "@/components/ui";
import { Building2, CircleHelp, Coins, Factory, ListOrdered, LogIn, Mail, MapPin, MessageSquare, Radar, ShieldCheck, Store, Target, UserPlus, UserRound, UsersRound, Layers } from "lucide-react";
import { INDUSTRY_PAGES, LOCATION_PAGES, MEGA_INDUSTRIES, MEGA_PROFESSIONALS, OPPORTUNITY_PAGE, PRODUCT_PAGES, pageFor } from "@/lib/marketing/site-map";
import { WRAP } from "./kit";
import { SiteHeader, type Mega } from "./site-header";

const DB_ICON = { b2b: <Layers size={16} />, companies: <Building2 size={16} />, local: <Store size={16} />, people: <UserRound size={16} /> } as const;
/** Menu wording where the brief names a role differently from its page title. */
const MENU_LABEL: Record<string, string> = { owners: "Business Owners" };
/** The short emirate codes people use day to day (shown as badges in the menu, C-119). */
const EMIRATE_SHORT: Record<string, string> = { "AE-DU": "DXB", "AE-AZ": "AUH", "AE-SH": "SHJ", "AE-AJ": "AJM", "AE-RK": "RAK", "AE-FU": "FUJ", "AE-UQ": "UAQ" };

export function SiteShell({ app, contactEmail, home = false, children }: { app: string; contactEmail: string; home?: boolean; children: ReactNode }) {
  const signIn = `${app}/sign-in`;
  const signUp = `${app}/sign-up`;
  const mail = `mailto:${contactEmail}`;
  const href = (path: string, q: Record<string, string> = {}) => `${app}${path}${Object.keys(q).length ? `?${new URLSearchParams(q)}` : ""}`;
  // Homepage sections: same page on the homepage, the homepage section anywhere else.
  const at = (id: string) => (home ? `#${id}` : `/#${id}`);

  const mega: Mega = {
    intro: { kicker: "Explore the platform", title: "UAE Business Intelligence Platform", line: "Companies, local businesses and the decision-makers behind them, across all seven emirates. Search and preview free.", cta: { label: "Explore the Platform", href: "/uae-b2b-database" } },
    columns: [
      {
        key: "databases", title: "Databases",
        items: [...PRODUCT_PAGES.map((p) => ({ label: p.label, href: p.path, hint: p.hint, icon: DB_ICON[p.key as keyof typeof DB_ICON] })), { label: OPPORTUNITY_PAGE.label, href: OPPORTUNITY_PAGE.path, hint: OPPORTUNITY_PAGE.hint, icon: <Radar size={16} /> }],
      },
      { key: "industries", title: "Industries", prefix: "/industries", items: MEGA_INDUSTRIES.map((k) => ({ label: pageFor(k).label, href: pageFor(k).path })), all: { label: "View all industries", href: "/industries" } },
      { key: "professionals", title: "Professionals", prefix: "/professionals", items: MEGA_PROFESSIONALS.map((k) => ({ label: MENU_LABEL[k] ?? pageFor(k).label, href: pageFor(k).path })), all: { label: "View all professionals", href: "/professionals" } },
      { key: "locations", title: "Locations", prefix: "/uae", items: LOCATION_PAGES.map((p) => ({ label: p.label, href: p.path, badge: EMIRATE_SHORT[p.code] })), all: { label: "View all locations", href: "/uae" } },
    ],
    // Habibi lives on the app home; signed-out visitors are taken to sign-in first.
    banner: { title: "Not sure where to start?", line: "Tell us your target market and we'll guide you to the right database, filters and workflow.", cta: { label: "Try Habibi", href: href("/app") } },
  };
  // Resources panel (C-116): homepage sections, index pages and the contact address only.
  const resources: Mega = {
    intro: { kicker: "Resources", title: "Learn the platform before you spend a credit", line: "How searches, previews, reveals and exports work, who UAEGTM is for, and where to get help.", cta: { label: "See how it works", href: at("how") } },
    columns: [
      {
        key: "learn", title: "Learn",
        items: [
          { label: "How it works", href: at("how"), hint: "Five steps, from search to saved list", icon: <ListOrdered size={16} /> },
          { label: "Use cases", href: at("teams"), hint: "The teams UAEGTM is built for", icon: <Target size={16} /> },
          { label: "Pricing", href: at("pricing"), hint: "Credits in one-time packs, no subscription", icon: <Coins size={16} /> },
          { label: "FAQ", href: at("faq"), hint: "Data, credits and previews", icon: <CircleHelp size={16} /> },
        ],
      },
      {
        key: "browse", title: "Browse the market",
        items: [
          { label: "All industries", href: "/industries", hint: "Twelve sectors, real estate to consulting", icon: <Factory size={16} /> },
          { label: "All professionals", href: "/professionals", hint: "The roles that sign and approve", icon: <UsersRound size={16} /> },
          { label: "All locations", href: "/uae", hint: "The seven emirates, one by one", icon: <MapPin size={16} /> },
          { label: "Opportunity Finder", href: OPPORTUNITY_PAGE.path, hint: "Local businesses missing a channel", icon: <Radar size={16} /> },
        ],
      },
      {
        key: "help", title: "Get help",
        items: [
          { label: "Contact sales", href: mail, hint: contactEmail, icon: <Mail size={16} /> },
          { label: "Privacy and data removal", href: mail, hint: "Ask what we hold, or remove it", icon: <ShieldCheck size={16} /> },
          { label: "Log in", href: signIn, hint: "Back to your workspace", icon: <LogIn size={16} /> },
          { label: "Create account", href: signUp, hint: "Search and preview for free", icon: <UserPlus size={16} /> },
        ],
      },
    ],
    banner: { title: "Want a hand with your first search?", line: "Tell us who you sell to and we'll reply with where to start.", cta: { label: "Contact sales", href: mail }, icon: <MessageSquare size={18} /> },
  };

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
          <FooterCol title="Platform" links={[...PRODUCT_PAGES.map((p): [string, string] => [p.label, p.path]), [OPPORTUNITY_PAGE.label, OPPORTUNITY_PAGE.path]]} />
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
