// Website frame (C-105): font, skip link, header navigation and footer shared by the homepage and every landing
// page. Menus come from the site map: a built page links to itself, an unbuilt one to the matching app search.
import type { ReactNode } from "react";
import { outfit, plexArabic } from "@/app/fonts";
import { cx, Logo } from "@/components/ui";
import { Bot, Newspaper, Plug, Briefcase, Building2, Calculator, Car, CircleHelp, Coins, Compass, Cpu, Crown, Factory, GraduationCap, Handshake, HardHat, Hotel, Landmark, ListOrdered, LogIn, Mail, MapPin, Megaphone, MessageSquare, Monitor, PackageCheck, Radar, Rocket, Settings2, ShieldCheck, ShoppingBag, Stethoscope, Store, Target, TrendingUp, Truck, UserPlus, UserRound, Users, UsersRound, Layers, Workflow, type LucideIcon } from "lucide-react";
import { COMPARE_PAGES, INDUSTRY_PAGES, LOCATION_PAGES, OPPORTUNITY_PAGE, PRODUCT_PAGES, pageFor } from "@/lib/marketing/site-map";
import { LOCATION_CONTENT } from "@/lib/marketing/locations";
import { LEGAL_GROUPS, LEGAL_PAGES } from "@/lib/legal/pages";
import { WRAP } from "./kit";
import { SiteHeader, type Mega, type MegaColumn, type Panel } from "./site-header";

const DB_ICON = { b2b: <Layers size={16} />, companies: <Building2 size={16} />, local: <Store size={16} />, people: <UserRound size={16} /> } as const;
/** Menu wording where the brief names a role differently from its page title. */
const MENU_LABEL: Record<string, string> = { owners: "Business Owners" };
/** The short emirate codes people use day to day (shown as badges in the menu, C-119). */
/** Menu icon and one short line for each industry and role page (menu only; founder, 2026-12-24). */
const MENU_ITEM: Record<string, [LucideIcon, string]> = {
  "real-estate": [Building2, "Developers, brokers and property managers"],
  construction: [HardHat, "Contractors, fit-out and engineering firms"],
  manufacturing: [Factory, "Plants, fabricators and industrial suppliers"],
  logistics: [Truck, "Freight, warehousing and shipping"],
  healthcare: [Stethoscope, "Hospitals, clinics and medical suppliers"],
  hospitality: [Hotel, "Hotels, restaurants and hospitality groups"],
  education: [GraduationCap, "Schools, universities and training centres"],
  consulting: [Briefcase, "Advisory, audit and professional services"],
  technology: [Cpu, "Software, IT services and telecoms"],
  finance: [Landmark, "Banks, fintechs, insurers and investors"],
  retail: [ShoppingBag, "Retail chains, brands and e-commerce"],
  automotive: [Car, "Dealers, workshops and fleet operators"],
  ceos: [Crown, "Strategy, budgets and the final say"],
  founders: [Rocket, "Run young companies end to end"],
  owners: [Store, "Decide on most things in smaller firms"],
  "managing-directors": [Briefcase, "Run operations and sign contracts"],
  coos: [Settings2, "Processes, vendors and daily running"],
  cfos: [Calculator, "Budgets, finance tools and approvals"],
  ctos: [Cpu, "Technology choices and engineering"],
  cmos: [Megaphone, "Brand, agencies and marketing spend"],
  "hr-directors": [Users, "Hiring, payroll and people systems"],
  "it-directors": [Monitor, "Infrastructure, security and IT vendors"],
  "sales-directors": [TrendingUp, "Sales teams, tools and targets"],
  "marketing-directors": [Target, "Campaigns, channels and agencies"],
  "business-development-directors": [Handshake, "Partnerships and new markets"],
  "procurement-managers": [PackageCheck, "Supplier selection and purchasing"],
  "operations-managers": [Workflow, "Sites, staff and day-to-day work"],
};
const EMIRATE_SHORT: Record<string, string> = { "AE-DU": "DXB", "AE-AZ": "AUH", "AE-SH": "SHJ", "AE-AJ": "AJM", "AE-RK": "RAK", "AE-FU": "FUJ", "AE-UQ": "UAQ" };

export function SiteShell({ app, contactEmail, home = false, children }: { app: string; contactEmail: string; home?: boolean; children: ReactNode }) {
  const signIn = `${app}/sign-in`;
  const signUp = `${app}/sign-up`;
  const mail = `mailto:${contactEmail}`;
  const href = (path: string, q: Record<string, string> = {}) => `${app}${path}${Object.keys(q).length ? `?${new URLSearchParams(q)}` : ""}`;
  // Homepage sections: same page on the homepage, the homepage section anywhere else.
  const at = (id: string) => (home ? `#${id}` : `/#${id}`);

  // One panel per top item (C-124). Columns are built from the site map, so every link is a live page.
  const group = (key: string, title: string, keys: string[], label: (k: string) => string = (k) => pageFor(k).label): MegaColumn => ({
    key, title,
    items: keys.map((k) => {
      const m = MENU_ITEM[k];
      const Icon = m?.[0];
      return { label: label(k), href: pageFor(k).path, hint: m?.[1], icon: Icon ? <Icon size={16} /> : undefined };
    }),
  });
  const db = (k: string) => { const p = PRODUCT_PAGES.find((x) => x.key === k)!; return { label: p.label, href: p.path, hint: p.hint, icon: DB_ICON[k as keyof typeof DB_ICON] }; };
  const platform: Mega = {
    intro: { kicker: "Explore the platform", title: "UAE Business Intelligence Platform", line: "Companies, local businesses and the decision-makers behind them, across all seven emirates. Search and preview free.", cta: { label: "Explore the Platform", href: "/uae-b2b-database" } },
    columns: [
      { key: "b2b", title: "B2B intelligence", items: [db("b2b"), db("companies"), db("people")] },
      { key: "local", title: "Local business intelligence", items: [db("local"), { label: OPPORTUNITY_PAGE.label, href: OPPORTUNITY_PAGE.path, hint: OPPORTUNITY_PAGE.hint, icon: <Radar size={16} /> }] },
      {
        key: "app", title: "Search in the app",
        items: [
          { label: "Search companies", href: href("/app/companies"), hint: "Free to search and preview", icon: <Building2 size={16} /> },
          { label: "Search people", href: href("/app/people"), hint: "By job title, seniority and function", icon: <UsersRound size={16} /> },
          { label: "Search local businesses", href: href("/app/search"), hint: "By category, area and emirate", icon: <Store size={16} /> },
        ],
      },
    ],
    // Habibi lives on the app home; signed-out visitors are taken to sign-in first.
    banner: { title: "Not sure where to start?", line: "Tell us your target market and we'll guide you to the right database, filters and workflow.", cta: { label: "Try Habibi", href: href("/app") } },
  };
  const industries: Mega = {
    intro: { kicker: "Industries", title: "UAE databases by industry", line: "Companies and decision-makers sector by sector, with the filters and fictional sample records for each.", cta: { label: "View all industries", href: "/industries" } },
    columns: [
      group("property", "Property and industry", ["real-estate", "construction", "manufacturing", "logistics"]),
      group("services", "Services", ["healthcare", "hospitality", "education", "consulting"]),
      group("commerce", "Commerce and technology", ["technology", "finance", "retail", "automotive"]),
    ],
    banner: { title: "Selling into more than one sector?", line: "Combine industries, emirates and company size in one company search.", cta: { label: "Search companies", href: href("/app/companies") }, icon: <Factory size={18} /> },
  };
  const professionals: Mega = {
    intro: { kicker: "Professionals", title: "UAE decision-makers by role", line: "The people who sign, approve and buy, each page with the job titles we search and a masked sample.", cta: { label: "View all professionals", href: "/professionals" } },
    columns: [
      group("leaders", "Owners and leaders", ["ceos", "founders", "owners", "managing-directors", "coos"], (k) => MENU_LABEL[k] ?? pageFor(k).label),
      group("chiefs", "Function heads", ["cfos", "ctos", "cmos", "hr-directors", "it-directors"]),
      group("growth", "Sales, buying and operations", ["sales-directors", "marketing-directors", "business-development-directors", "procurement-managers", "operations-managers"]),
    ],
    banner: { title: "Looking for a title we don't list?", line: "Search any job title, seniority or function in the People search.", cta: { label: "Search people", href: href("/app/people") }, icon: <Briefcase size={18} /> },
  };
  const emirate = (p: (typeof LOCATION_PAGES)[number]) => ({ label: p.label, href: p.path, badge: EMIRATE_SHORT[p.code], hint: LOCATION_CONTENT.find((l) => l.code === p.code)!.areas.slice(0, 2).map(([a]) => a).join(", ") });
  const locations: Mega = {
    intro: { kicker: "Locations", title: "All seven emirates", line: "Companies, people and local businesses emirate by emirate, down to the areas inside each one.", cta: { label: "View all locations", href: "/uae" } },
    columns: [
      { key: "north", title: "Dubai and Abu Dhabi", items: LOCATION_PAGES.slice(0, 2).map(emirate) },
      { key: "rest", title: "Northern Emirates", items: LOCATION_PAGES.slice(2).map(emirate) },
    ],
    banner: { title: "Covering more than one emirate?", line: "Pick several emirates in one search, or narrow to a single area.", cta: { label: "Search companies", href: href("/app/companies") }, icon: <Compass size={18} /> },
  };
  // Resources panel (C-116): homepage sections, index pages and the contact address only.
  const resources: Mega = {
    intro: { kicker: "Resources", title: "Learn the platform before you spend a credit", line: "How searches, previews, reveals and exports work, who UAEGTM is for, and where to get help.", cta: { label: "See how it works", href: at("how") } },
    columns: [
      {
        key: "learn", title: "Learn",
        items: [
          { label: "How it works", href: at("how"), hint: "Four stages, from a market to a saved list", icon: <ListOrdered size={16} /> },
          { label: "Use cases", href: "/use-cases", hint: "Thirteen prospecting jobs, worked through", icon: <Target size={16} /> },
          { label: "Pricing", href: "/pricing", hint: "Credits in one-time packs, no subscription", icon: <Coins size={16} /> },
          { label: "Integrations", href: "/integrations", hint: "CSV, Slack, Google Sheets and more", icon: <Plug size={16} /> },
          { label: "MCP & AI assistants", href: "/integrations/mcp", hint: "Claude and ChatGPT, in development", icon: <Bot size={16} /> },
          { label: "Help Center", href: "/help", hint: "Guides, credits and troubleshooting", icon: <CircleHelp size={16} /> },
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
          { label: "Press & media kit", href: "/press", hint: "Logos, screenshots and company facts", icon: <Newspaper size={16} /> },
          { label: "Log in", href: signIn, hint: "Back to your workspace", icon: <LogIn size={16} /> },
          { label: "Create account", href: signUp, hint: "Search and preview for free", icon: <UserPlus size={16} /> },
        ],
      },
    ],
    banner: { title: "Want a hand with your first search?", line: "Tell us who you sell to and we'll reply with where to start.", cta: { label: "Contact sales", href: mail }, icon: <MessageSquare size={18} /> },
  };

  const panels: Panel[] = [
    { label: "Platform", mega: platform, paths: [...PRODUCT_PAGES, OPPORTUNITY_PAGE].map((x) => x.path) },
    { label: "Industries", mega: industries, prefix: "/industries" },
    { label: "Professionals", mega: professionals, prefix: "/professionals" },
    { label: "Locations", mega: locations, prefix: "/uae" },
    { label: "Resources", mega: resources },
  ];

  return (
    <div className={cx(outfit.variable, plexArabic.variable, "site flex flex-1 flex-col bg-cream text-black")}>
      <a href="#main" className="sr-only z-50 rounded bg-white px-3 py-2 text-sm focus:not-sr-only focus:fixed focus:left-3 focus:top-3">Skip to content</a>
      <SiteHeader panels={panels} extra={[{ label: "Pricing", href: "/pricing" }]} signIn={signIn} cta={{ label: "Get started", href: signUp }} homeHref={home ? "#top" : "/"} />
      <main id="main" className="flex-1">{children}</main>
      <footer className="border-t border-white/10 bg-black text-cream">
        <div className={cx(WRAP, "grid gap-10 py-16 sm:grid-cols-3 lg:grid-cols-[minmax(0,2.6fr)_repeat(6,minmax(0,1.5fr))]")}>
          <div className="sm:col-span-3 lg:col-span-1">
            <Logo size={20} tone="dark" />
            <p className="mt-4 max-w-[18rem] text-sm leading-6 text-cream/70">UAE business intelligence: companies, local businesses and decision-makers across the seven emirates.</p>
          </div>
          <FooterCol title="Platform" links={[...PRODUCT_PAGES.map((p): [string, string] => [p.label, p.path]), [OPPORTUNITY_PAGE.label, OPPORTUNITY_PAGE.path]]} />
          <FooterCol title="Industries" links={INDUSTRY_PAGES.slice(0, 6).map((p): [string, string] => [p.label, p.path])} />
          <FooterCol title="Locations" links={LOCATION_PAGES.map((p): [string, string] => [p.label, p.path])} />
          <FooterCol title="Resources" links={[["How it works", at("how")], ["Use cases", "/use-cases"], ["Help Center", "/help"], ["Pricing", "/pricing"], ["Integrations", "/integrations"], ["MCP & AI assistants", "/integrations/mcp"], ["Press & media kit", "/press"]]} />
          <FooterCol title="Compare" links={COMPARE_PAGES.map((p): [string, string] => [p.label, p.path])} />
          <FooterCol title="Company" links={[["Contact", "/contact"], ["Log in", signIn], ["Create account", signUp]]} />
        </div>
        <div className="border-t border-white/10">
          <div className={cx(WRAP, "grid gap-8 py-8 sm:grid-cols-2")}>
            {LEGAL_GROUPS.map((g) => (
              <nav key={g.group} aria-label={g.title}>
                <h2 className="text-xs font-semibold uppercase tracking-[0.16em] text-cream/70">{g.title}</h2>
                <ul className="mt-3 flex flex-wrap gap-x-6 gap-y-2">
                  {LEGAL_PAGES.filter((p) => p.group === g.group).map((p) => <li key={p.key}><a href={p.path} className="text-sm text-cream hover:text-sage">{p.label}</a></li>)}
                </ul>
              </nav>
            ))}
          </div>
        </div>
        <div className="border-t border-white/10">
          <div className={cx(WRAP, "flex flex-col gap-2 py-6 text-xs text-cream/70 sm:flex-row sm:items-center sm:justify-between")}>
            <p>© {new Date().getUTCFullYear()} UAEGTM. All rights reserved.</p>
            <p>Privacy and data removal requests: <a href="/data-removal" className="text-cream underline underline-offset-4">Data Removal</a> or <a href={mail} className="text-cream underline underline-offset-4">{contactEmail}</a></p>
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
