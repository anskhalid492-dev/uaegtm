// Synthetic B2B dataset with the structure of the founder's B2B export (profile:
// docs/data/profiles/b2b-sample-2026-12-16.md; C-53). Entirely fictional: only the column headers and
// the aggregate shape (completeness, formats, distributions) are reproduced. No value comes from any
// real file.
//
// Contact values:
// - Emails, websites and domains use reserved names only (RFC 2606: example.com and *.example).
// - LinkedIn URLs all start with "uaegtm-synthetic-".
// - Phones: the same fictional patterns as the Fitness generator (UAE +971 x 555 01xx, US 555-01xx,
//   UK Ofcom drama range). Those ranges are small, so with `distinct` each number is kept only on its
//   first company; storage per phone is measured on those and scaled to the profile's 82%.
//
// Planted structures (manifest), for the normaliser's tests:
// - generic role mailboxes listed as a person's email (→ company's generic email)
// - companies of one group sharing a domain under different names (→ review group, never merged)
// - `update` mode: the same people re-exported later with title changes, job changes (a person moves
//   to another company) and recycled work emails (a leaver's address now on a new person)

export const B2B_HEADERS_23 = ["First Name", "Last Name", "Title", "Company", "Company Name for Emails", "Email", "# Employees", "Industry", "Keywords", "Person Linkedin Url", "Website", "Company Linkedin Url", "Facebook Url", "Twitter Url", "City", "State", "Country", "Company Address", "Company City", "Company State", "Company Country", "Company Phone", "SEO Description"];
export const B2B_HEADERS_26 = [...B2B_HEADERS_23.slice(0, 6), "Email Status", ...B2B_HEADERS_23.slice(6), "Technologies", "Annual Revenue"];

export type B2BManifest = {
  seed: number;
  people: number;
  companies: number;
  genericEmails: number;
  sharedDomainCompanies: number;
  titleChanges: number;
  jobChanges: number;
  recycledEmails: number;
  note: string;
};

type Company = { n: number; name: string; altName: string; domain: string; employees: number; industry: string; keywords: string[]; technologies: string[]; revenue: string; hq: { country: string; city: string; state: string; address: string }; phone: string; facebook: boolean; twitter: boolean };
type Person = { n: number; first: string; last: string; title: string; company: Company; email: string; linkedin: string; city: string };

const FIRST = ["Aisha", "Omar", "Layla", "Yusuf", "Sara", "Karim", "Noor", "Hassan", "Mariam", "Rami", "Dana", "Tariq", "Hiba", "Faisal", "Lina", "Ziad", "Rania", "Adel", "Huda", "Samir", "Priya", "Arjun", "Meera", "Rohan", "Anna", "James", "Emily", "Lucas", "Sofia", "Daniel", "Elena", "Marco", "Chloe", "Victor", "Ines", "Felix"];
const LAST = ["Haddad", "Nasser", "Rahman", "Saleh", "Khalil", "Mansour", "Farah", "Aziz", "Qasim", "Darwish", "Hamdan", "Sabbagh", "Menon", "Iyer", "Kapoor", "Nair", "Carter", "Bennett", "Moreau", "Rossi", "Keller", "Novak", "Silva", "Duarte", "Lindqvist", "Okafor"];
const WORD_A = ["Al", "Blue", "Gulf", "Desert", "Falcon", "Pearl", "Summit", "Harbor", "Crescent", "Oasis", "Atlas", "Nova", "Vertex", "Meridian", "Horizon", "Cedar", "Coral", "Sterling", "Apex", "Lumen"];
const WORD_B = ["Logistics", "Trading", "Technologies", "Holdings", "Consulting", "Engineering", "Properties", "Systems", "Ventures", "Industries", "Solutions", "Partners", "Capital", "Health", "Media", "Energy", "Foods", "Interiors", "Security", "Analytics"];
const SUFFIX = ["LLC", "L.L.C", "FZE", "FZ-LLC", "Ltd", "PJSC", "Group", "DMCC"];
const INDUSTRIES = ["information technology and services", "construction", "real estate", "oil and energy", "logistics and supply chain", "hospitality", "financial services", "banking", "retail", "management consulting", "marketing and advertising", "telecommunications", "hospital and health care", "education management", "facilities services", "food and beverages", "airlines and aviation", "computer software", "insurance", "staffing and recruiting", "civil engineering", "investment management", "automotive", "government administration", "mechanical or industrial engineering", "wholesale", "events services", "architecture and planning", "legal services", "media production"];
const KEYWORDS = ["b2b", "saas", "logistics", "freight forwarding", "warehousing", "facility management", "real estate development", "property management", "digital marketing", "consulting", "erp", "cloud services", "cybersecurity", "hvac", "fit out", "interior design", "event management", "catering", "recruitment", "it services", "fintech", "payments", "e-commerce", "oil and gas services", "renewable energy", "construction management", "procurement", "training", "healthcare services", "education"];
const TECHNOLOGIES = ["Salesforce", "HubSpot", "Google Analytics", "Google Tag Manager", "Microsoft Office 365", "Outlook", "WordPress", "Cloudflare", "Amazon AWS", "Microsoft Azure", "Zendesk", "Slack", "Zoom", "Mailchimp", "Shopify", "Oracle", "SAP", "Zoho", "Jira", "Atlassian Confluence", "Hotjar", "Facebook Pixel", "LinkedIn Insight Tag", "Google Workspace", "Workday", "Tableau", "Power BI", "Intercom", "Stripe", "Nginx", "Apache", "React", "Vimeo", "YouTube", "reCAPTCHA", "Bootstrap", "jQuery", "Mobile Friendly", "Remote", "DocuSign"];
const TITLES: [string, number][] = [
  ["Director of Sales", 6], ["Head of Marketing", 6], ["Operations Director", 5], ["Head of Procurement", 4], ["Finance Director", 4], ["Director of Business Development", 5], ["Head of IT", 4], ["HR Director", 4],
  ["Founder", 4], ["Co-Founder & CEO", 3], ["Owner", 3], ["Managing Partner", 2], ["Chief Executive Officer", 2], ["Chief Financial Officer", 1], ["CTO", 1], ["Managing Director", 2],
  ["Vice President, Sales", 2], ["General Manager", 3], ["Sales Manager", 4], ["Marketing Manager", 3], ["Senior Software Engineer", 2], ["Account Executive", 2], ["Legal Counsel", 1], ["Executive Assistant", 1], ["Business Analyst", 1], ["Regional Head - Projects", 2],
];
const HQ: [string, string, string, number][] = [
  ["United Arab Emirates", "Dubai", "Dubai", 33], ["United Arab Emirates", "Abu Dhabi", "Abu Dhabi", 10], ["United Arab Emirates", "Sharjah", "Sharjah", 3], ["United Arab Emirates", "Ajman", "Ajman", 1], ["United Arab Emirates", "Ras Al Khaimah", "Ras Al Khaimah", 1],
  ["United States", "New York", "New York", 6], ["United States", "San Francisco", "California", 6], ["United Kingdom", "London", "England", 7], ["Switzerland", "Zurich", "Zurich", 4], ["India", "Mumbai", "Maharashtra", 4], ["Saudi Arabia", "Riyadh", "Riyadh Region", 4], ["Germany", "Munich", "Bavaria", 3], ["France", "Paris", "Ile-de-France", 3], ["Singapore", "Singapore", "", 2], ["Netherlands", "Amsterdam", "North Holland", 2],
];
const GENERIC = ["info", "sales", "contact", "hello"];

export type B2BOptions = {
  people: number;
  seed: number;
  /** Average people per company (the founder's sample is ~1.0; larger sets usually share companies). */
  peoplePerCompany?: number;
  /** 26 columns (Email Status, Technologies, Annual Revenue) or the first file's 23. */
  columns?: 23 | 26;
  /** Unique names and phone values (for runs larger than a fixture). */
  distinct?: boolean;
  /** A later re-export of the same people with changes. */
  update?: { titleChange: number; jobChange: number; recycledEmails: number };
};

export function generateB2B(o: B2BOptions): { headers: string[]; rows: string[][]; csv: string; manifest: B2BManifest } {
  let s = o.seed >>> 0;
  const rnd = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const pick = <T,>(a: T[]): T => a[Math.floor(rnd() * a.length)];
  const chance = (p: number) => rnd() < p;
  const int = (a: number, b: number) => a + Math.floor(rnd() * (b - a + 1));
  const weighted = <T extends unknown[]>(a: T[]): T => {
    const total = a.reduce((n, x) => n + (x[x.length - 1] as number), 0);
    let r = rnd() * total;
    for (const x of a) if ((r -= x[x.length - 1] as number) < 0) return x;
    return a[a.length - 1];
  };
  const sample = <T,>(a: T[], k: number) => {
    const c = [...a];
    const out: T[] = [];
    while (out.length < k && c.length) out.push(c.splice(Math.floor(rnd() * c.length), 1)[0]);
    return out;
  };
  const slug = (x: string) => x.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const usedPhones = new Set<string>();
  let seq = 0;
  const phone = (country: string, state: string) => {
    const n = String(seq++ % 100).padStart(2, "0");
    const p =
      country === "United Arab Emirates" ? `+971 ${{ Dubai: "4", "Abu Dhabi": "2", Sharjah: "6", Ajman: "6", "Ras Al Khaimah": "7" }[state] ?? "4"} 555 01${n}`
      : country === "United States" ? `(212) 555-01${n}`
      : country === "United Kingdom" ? `+44 20 7946 0${String(seq % 1000).padStart(3, "0")}`
      : chance(0.5) ? `+971 4 555 01${n}` : `+1 415 555 01${n}`; // no published fictional range for other countries: a fictional UAE or US office number
    if (o.distinct && usedPhones.has(p)) return "";
    usedPhones.add(p);
    return chance(0.05) ? `'${p}` : p;
  };
  const employees = () => {
    const r = rnd();
    return r < 0.25 ? int(10001, 244000) : r < 0.5 ? int(1001, 10000) : r < 0.75 ? int(201, 1000) : int(2, 200);
  };

  // Companies
  const ppc = o.peoplePerCompany ?? 1.3;
  const nCompanies = Math.max(1, Math.round(o.people / ppc));
  const companies: Company[] = [];
  const manifest: B2BManifest = { seed: o.seed, people: o.people, companies: nCompanies, genericEmails: 0, sharedDomainCompanies: 0, titleChanges: 0, jobChanges: 0, recycledEmails: 0, note: "Entirely fictional. See the header of src/lib/synthetic/b2b.ts." };
  for (let n = 0; n < nCompanies; n++) {
    const base = `${pick(WORD_A)} ${pick(WORD_B)}${o.distinct || n >= 400 ? ` ${n.toString(36).toUpperCase()}` : ""}`;
    const suffix = chance(0.12) ? ` ${pick(SUFFIX)}` : "";
    const [country, city, state] = weighted(HQ);
    const hasHq = chance(0.93);
    let domain = `co${n}.example`;
    // Group companies: every 100th company shares the previous company's domain under its own name.
    if (n % 100 === 99 && companies.length) {
      domain = companies[n - 1].domain;
      manifest.sharedDomainCompanies += 2;
    }
    companies.push({
      n,
      name: `${base}${suffix}`,
      altName: chance(0.16) ? `${base} ${pick(["Group", "International", "Middle East"])}` : base,
      domain,
      employees: employees(),
      industry: chance(0.99) ? pick(INDUSTRIES) : "",
      keywords: chance(0.87) ? sample(KEYWORDS, int(5, 11)) : [],
      technologies: chance(0.96) ? sample(TECHNOLOGIES, int(15, 36)) : [],
      revenue: chance(0.64) ? String(int(1, 5000) * 100000) : "",
      hq: hasHq ? { country, city: chance(0.89) ? city : "", state: chance(0.95) ? state : "", address: `${int(1, 400)} Synthetic Street, ${city}` } : { country: "", city: "", state: "", address: "" },
      phone: chance(0.82) ? phone(country, state) : "",
      facebook: chance(0.72),
      twitter: chance(0.69),
    });
  }

  // People
  const people: Person[] = [];
  const usedEmails = new Set<string>();
  for (let n = 0; n < o.people; n++) {
    const company = n < nCompanies ? companies[n] : pick(companies);
    const first = pick(FIRST);
    const last = pick(LAST);
    const [title] = weighted(TITLES);
    let email: string;
    if (chance(0.03)) {
      email = `${pick(GENERIC)}@${company.domain}`;
      manifest.genericEmails++;
    } else {
      const r = rnd();
      const local = r < 0.52 ? `${first}.${last}` : r < 0.65 ? `${first[0]}${last}` : r < 0.77 ? first : r < 0.9 ? `${first}${last[0]}` : `${first[0]}.${last}`;
      const dom = chance(0.92) ? company.domain : `mail.${company.domain}`;
      email = `${local.toLowerCase()}@${dom}`;
      for (let k = 2; usedEmails.has(email); k++) email = `${local.toLowerCase()}${k}@${dom}`;
    }
    usedEmails.add(email);
    people.push({ n, first, last, title, company, email, linkedin: `http://www.linkedin.com/in/uaegtm-synthetic-${n.toString(36)}`, city: chance(0.04) ? "Dubai" : "" });
  }

  // A later re-export: changes are planted deterministically on top of the same people.
  if (o.update) {
    const u = o.update;
    for (const p of people) {
      if (chance(u.jobChange)) {
        const to = pick(companies);
        if (to !== p.company) {
          const local = p.email.split("@")[0];
          p.company = to;
          p.email = `${local}@${to.domain}`;
          for (let k = 2; usedEmails.has(p.email); k++) p.email = `${local}${k}@${to.domain}`;
          usedEmails.add(p.email);
          manifest.jobChanges++;
          continue;
        }
      }
      if (chance(u.titleChange)) {
        p.title = `Senior ${p.title}`;
        manifest.titleChanges++;
      }
    }
    // Recycled addresses: a new person (new LinkedIn profile) now holds a leaver's work email.
    for (let k = 0; k < u.recycledEmails && k < people.length; k++) {
      const leaver = people[k * 7 % people.length];
      if (leaver.email.split("@")[0].match(/^(info|sales|contact|hello)$/)) continue;
      people.push({ ...leaver, n: o.people + k, first: pick(FIRST), last: pick(LAST), linkedin: `http://www.linkedin.com/in/uaegtm-synthetic-new-${k.toString(36)}` });
      leaver.email = "";
      manifest.recycledEmails++;
    }
  }

  const headers = o.columns === 23 ? B2B_HEADERS_23 : B2B_HEADERS_26;
  const rows = people.map((p) => {
    const c = p.company;
    const cname = slug(c.altName);
    const v: Record<string, string> = {
      "First Name": p.first,
      "Last Name": p.last,
      Title: p.title,
      Company: c.name,
      "Company Name for Emails": c.altName,
      Email: p.email,
      "Email Status": p.email ? "Verified" : "",
      "# Employees": String(c.employees),
      Industry: c.industry,
      Keywords: c.keywords.join(", "),
      "Person Linkedin Url": p.linkedin,
      Website: `http://www.${c.domain}`,
      "Company Linkedin Url": `http://www.linkedin.com/company/uaegtm-synthetic-co-${c.n.toString(36)}`,
      "Facebook Url": c.facebook ? `https://www.facebook.com/uaegtm.synthetic.${cname}` : "",
      "Twitter Url": c.twitter ? `https://twitter.com/uaegtm_synthetic_${cname.replace(/-/g, "_").slice(0, 20)}` : "",
      City: p.city,
      State: p.city ? "Dubai" : "",
      Country: "United Arab Emirates",
      "Company Address": c.hq.address,
      "Company City": c.hq.city,
      "Company State": c.hq.state,
      "Company Country": c.hq.country,
      "Company Phone": c.phone,
      "SEO Description": `${c.altName} is a fictional company used for testing.`,
      Technologies: c.technologies.join(", "),
      "Annual Revenue": c.revenue,
    };
    return headers.map((h) => v[h] ?? "");
  });
  const q = (x: string) => (/[",\n]/.test(x) ? `"${x.replace(/"/g, '""')}"` : x);
  const csv = [headers, ...rows].map((r) => r.map(q).join(",")).join("\n") + "\n";
  manifest.people = people.length;
  return { headers, rows, csv, manifest };
}
