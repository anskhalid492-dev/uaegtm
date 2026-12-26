// Product boxes a writer can place in an article with ":::cta key" (C-141). Each one points at a live page in
// the site map, so an article can never link a reader to something that isn't built. The editor lists these.
import { copyFor } from "@/lib/marketing/inventory";

export type Cta = { key: string; title: string; line: string; label: string; href: string };

export const CTAS: Cta[] = [
  { key: "b2b", title: "Search UAE companies and the people who run them", line: "Filter by emirate, industry, size and job title, and see results before you spend a credit.", label: "Explore the B2B Database", href: copyFor("b2b").path },
  { key: "companies", title: "Build a list of UAE companies that fit your market", line: "Industry, headcount, emirate and website on every record you search.", label: "See the Company Database", href: copyFor("companies").path },
  { key: "people", title: "Find the decision-makers behind UAE companies", line: "Search by title, seniority and function across the seven emirates.", label: "See the people search", href: copyFor("people").path },
  { key: "local", title: "Find local businesses area by area", line: "Clinics, cafés, salons and services, with the channels each listing has on file.", label: "Search local businesses", href: copyFor("local").path },
  { key: "opportunity", title: "Spot businesses missing a website or a booking link", line: "Opportunity Finder searches local listings by what they don't have yet.", label: "Open Opportunity Finder", href: copyFor("opportunity").path },
  { key: "pricing", title: "Pay for what you reveal, not for seats", line: "Searching and previewing are free. Credits are used when you reveal a contact or export records.", label: "View pricing", href: copyFor("pricing").path },
];
export const ctaFor = (key: string) => CTAS.find((c) => c.key === key) ?? null;
