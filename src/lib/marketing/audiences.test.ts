import { describe, expect, it } from "vitest";
import { INDUSTRY_CONTENT } from "./industries";
import { copyFor, INVENTORY } from "./inventory";
import { LOCATION_CONTENT } from "./locations";
import { PROFESSIONAL_CONTENT } from "./professionals";
import { EMIRATES } from "./home";
import { FILTER_NAMES, findHref, INDUSTRY_EXTRA, industryFaqs, industryShots } from "./industry-pages";
import { professionalFor } from "./professionals";
import { roleFaqs, roleNarrow, roleSampleCsv, roleTabs } from "./professional-pages";

const industryKeys = INDUSTRY_CONTENT.map((i) => i.key);
const roleKeys = PROFESSIONAL_CONTENT.map((p) => p.key);
const fp = (s: string) => s.toLowerCase().replace(/[^a-z ]/g, "").split(" ").slice(0, 6).join(" ");

describe("industry and professional pages (C-105 phases 2-3)", () => {
  it("has the founder's 12 industries and 15 roles, each with live inventory copy", () => {
    expect(industryKeys).toHaveLength(12);
    expect(roleKeys).toHaveLength(15);
    for (const k of [...industryKeys, ...roleKeys]) expect(INVENTORY.find((p) => p.key === k)?.status, k).toBe("live");
    for (const p of PROFESSIONAL_CONTENT) expect(copyFor(p.key).path, p.key).toBe(`/professionals/${copyFor(p.key).path.split("/").pop()}`);
    for (const i of INDUSTRY_CONTENT) expect(copyFor(i.key).path, i.key).toMatch(/^\/industries\/[a-z-]+$/);
  });

  it("every highlight is a phrase of its headline, and cross-links point at real pages", () => {
    for (const c of [...INDUSTRY_CONTENT, ...PROFESSIONAL_CONTENT]) {
      expect(copyFor(c.key).h1, c.key).toContain(c.mark);
      expect(c.related, c.key).not.toContain(c.key);
    }

    for (const i of INDUSTRY_CONTENT) {
      for (const r of i.roles) expect(roleKeys, `${i.key} → ${r}`).toContain(r);
      for (const r of i.related) expect(industryKeys, `${i.key} → ${r}`).toContain(r);
    }
    for (const p of PROFESSIONAL_CONTENT) {
      for (const s of p.segments) expect(industryKeys, `${p.key} → ${s}`).toContain(s);
      for (const r of p.related) expect(roleKeys, `${p.key} → ${r}`).toContain(r);
      expect(p.titles.length, p.key).toBeLessThanOrEqual(5); // People search takes up to five titles
    }
  });

  it("no two pages share copy: overviews, who-paragraphs, use cases, FAQs, closing lines, sample captions", () => {
    const all = [
      ...INDUSTRY_CONTENT.flatMap((i) => [...i.overview, ...i.uses.map((u) => u[1]), i.sample.caption]),
      ...PROFESSIONAL_CONTENT.flatMap((p) => [p.who, ...p.why.map((w) => w[1]), p.sample.caption]),
    ];
    const dupes = all.map(fp).filter((x, i, a) => a.indexOf(x) !== i);
    expect(dupes).toEqual([]);
    const qs = [...INDUSTRY_CONTENT, ...PROFESSIONAL_CONTENT].flatMap((c) => c.faqs.map((f) => f.q.toLowerCase()));
    expect(qs.filter((q, i) => qs.indexOf(q) !== i)).toEqual([]);
  });

  it("stays honest: no counts, no contact values, no claims of full coverage or data for sale", () => {
    for (const c of [...INDUSTRY_CONTENT, ...PROFESSIONAL_CONTENT]) {
      const text = JSON.stringify(c);
      expect(text, c.key).not.toMatch(/@|\+971|\b05\d[ -]?\d{3}/);
      expect(text, c.key).not.toMatch(/\b(every|all) (ceo|cfo|cto|owner|founder|company|business|contractor|clinic)s? in the uae\b/i);
      expect(text, c.key).not.toMatch(/\b\d[\d,]*\+? (companies|contacts|records|businesses|people|decision-makers)\b/i);
      expect(text, c.key).not.toMatch(/verified (emails|contacts|data)|email list for sale|buy (an? )?(email|contact) list/i);
    }
  });
});

describe("emirate pages (C-105 phase 4)", () => {
  it("covers all seven emirates, each live, with marks in the headline and real cross-links", () => {
    expect(LOCATION_CONTENT.map((l) => l.code).sort()).toEqual(EMIRATES.map((e) => e.code).sort());
    for (const l of LOCATION_CONTENT) {
      expect(copyFor(l.key).status, l.key).toBe("live");
      expect(copyFor(l.key).path, l.key).toMatch(/^\/uae\/[a-z-]+$/);
      expect(copyFor(l.key).h1, l.key).toContain(l.mark);
      expect(l.final.title, l.key).toContain(l.final.mark);
      for (const s of l.sectors) expect(industryKeys, `${l.key} → ${s}`).toContain(s);
      for (const r of l.related) expect(LOCATION_CONTENT.map((x) => x.key), `${l.key} → ${r}`).toContain(r);
      expect(l.related, l.key).not.toContain(l.key);
    }
  });

  it("emirate pages don't share copy and make no counts or coverage claims", () => {
    const all = LOCATION_CONTENT.flatMap((l) => [...l.overview, ...l.uses.map((u) => u[1]), l.final.title, l.final.line, l.sample.caption, ...l.faqs.map((f) => f.q)]);
    expect(all.map(fp).filter((x, i, a) => a.indexOf(x) !== i)).toEqual([]);
    for (const l of LOCATION_CONTENT) {
      const text = JSON.stringify(l);
      expect(text, l.key).not.toMatch(/@|\+971/);
      expect(text, l.key).not.toMatch(/\b\d[\d,]*\+? (companies|contacts|records|businesses|people)\b/i);
      expect(text, l.key).not.toMatch(/\b(every|all) (company|business)(es)? in\b/i);
    }
  });
});

// Industry page redesign (C-115): searches and filters must exist in the app, so nothing on the page promises
// a filter we don't have.
describe("industry pages: real searches and filters (C-115)", () => {
  it("every industry has a search per segment and filters per scenario", () => {
    expect(Object.keys(INDUSTRY_EXTRA).sort()).toEqual([...industryKeys].sort());
    for (const c of INDUSTRY_CONTENT) {
      const x = INDUSTRY_EXTRA[c.key];
      expect(x.find, c.key).toHaveLength(c.segments.length);
      expect(x.scenarios, c.key).toHaveLength(c.uses.length);
      expect(x.scenarios[0].filters.length, c.key).toBeGreaterThanOrEqual(3);
    }
  });

  it("uses only filter names the app shows, for the search it names", () => {
    for (const [key, x] of Object.entries(INDUSTRY_EXTRA))
      for (const s of x.scenarios)
        for (const f of s.filters) expect(FILTER_NAMES[s.kind], `${key}: ${f}`).toContain(f.split(": ")[0]);
  });

  it("links each segment to a real app search with keywords, and the hero shows only fictional records", () => {
    for (const c of INDUSTRY_CONTENT) {
      for (const f of INDUSTRY_EXTRA[c.key].find) expect(findHref("", f)).toMatch(/^\/app\/(companies|people|search)\?q=[^&]+$/);
      const shots = industryShots(c);
      for (const r of shots.companies.rows) expect(r.domain, c.key).toMatch(/\.example$/);
      expect(JSON.stringify(shots), c.key).not.toMatch(/@|\+971/);
    }
  });
});

describe("industry FAQs (C-118)", () => {
  it("gives every industry at least ten distinct questions, naming the industry, with no prices or counts", () => {
    for (const c of INDUSTRY_CONTENT) {
      const faqs = industryFaqs(c, "hello@example.com", c.roles.map((k) => professionalFor(k)));
      expect(faqs.length, c.key).toBeGreaterThanOrEqual(10);
      expect(new Set(faqs.map((f) => f.q.toLowerCase())).size, c.key).toBe(faqs.length);
      expect(faqs.filter((f) => f.q.toLowerCase().includes(c.name.toLowerCase())).length, c.key).toBeGreaterThanOrEqual(6);
      for (const f of faqs) expect(`${f.q} ${f.a}`, c.key).not.toMatch(/AED\s*\d|\d+\s*credits?\b|ready-made|\bguarantee/i);
    }
  });
});

describe("professional pages (C-119)", () => {
  it("use real filters and searches, and give every role at least ten distinct FAQs with no prices", () => {
    for (const p of PROFESSIONAL_CONTENT) {
      for (const f of roleNarrow(p)) expect(FILTER_NAMES.people, `${p.key}: ${f}`).toContain(f.split(": ")[0]);
      for (const t of roleTabs("", p)) {
        expect(t.href, p.key).toMatch(/^\/app\/people\?title=[^&]+&industry=[^&]+$/);
        for (const f of t.filters) expect(FILTER_NAMES.people, `${p.key}: ${f}`).toContain(f.split(": ")[0]);
      }
      const faqs = roleFaqs(p, "hello@example.com");
      expect(faqs.length, p.key).toBeGreaterThanOrEqual(10);
      expect(new Set(faqs.map((f) => f.q.toLowerCase())).size, p.key).toBe(faqs.length);
      for (const f of faqs) expect(`${f.q} ${f.a}`, p.key).not.toMatch(/AED\s*\d|\d+\s*credits?\b|ready-made|\bguarantee/i);
    }
  });
});

describe("professional page samples (C-121)", () => {
  it("give every role eight fictional people with masked contact cells only", () => {
    for (const p of PROFESSIONAL_CONTENT) {
      const [note, header, ...rows] = roleSampleCsv(p);
      expect(note[1], p.key).toMatch(/FICTIONAL DEMONSTRATION DATA/);
      expect(rows, p.key).toHaveLength(8);
      for (const r of rows) expect(r, p.key).toHaveLength(header.length);
      const contact = rows.flatMap((r) => r.slice(8));
      for (const v of contact) expect(v === "not on file" || v.includes("•"), `${p.key}: ${v}`).toBe(true);
      for (const v of rows.map((r) => r[8]).filter((v) => v.includes("@"))) expect(v, p.key).toMatch(/^[a-z]•••@[a-z0-9]+\.example$/);
      for (const v of rows.map((r) => r[9])) expect(v.replace("+971", ""), p.key).not.toMatch(/\d/);
      expect(new Set(rows.map((r) => r[0])).size, `${p.key}: names repeat`).toBe(8);
    }
  });
});
