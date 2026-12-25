import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { fill, parse, placeholders, plain, type Block } from "@/lib/help/markdown";
import { copyFor } from "@/lib/marketing/inventory";
import { composeEmail, validate } from "./contact";
import { LEGAL_DETAILS, LEGAL_REVIEWED } from "./details";
import { LEGAL_PAGES } from "./pages";

const KNOWN_VALUES = new Set(["contact", "validity", "packs", "reveal:email", "reveal:phone", "trial:credits", "trial:days"]);
const SAMPLE = { contact: "hello@example.com", validity: "expire 12 months after purchase", packs: "| Package | Credits |\n|---|---|\n| Starter | 3,500 |", "reveal:email": "1 credit", "reveal:phone": "2 credits" };
// The brief's banned habits, plus claims we can't make.
const BANNED = /not legal advice|i am not a (lawyer|legal advisor)|for informational purposes only|it is important to note|please be advised|we value your privacy|your privacy is our top priority|in today's digital|leverag|rest assured|we are committed to|\bfact:|disclaimer:|end-to-end encrypt|zero data retention|iso 27001|soc ?2|certified|data protection officer is|our dpo|eu representative is|\[(company|address|tbd|todo|placeholder)/i;
const REQUIRED: Record<string, string[]> = {
  "privacy-policy": ["Introduction", "Who We Are", "Scope of This Policy", "Information We Collect", "Account and Workspace Information", "Business and Professional Information", "Local Business Information", "Search, Lists and Product Activity", "Payment and Transaction Information", "Communications and Support", "Cookies and Similar Technologies", "How We Use Information", "How We Share Information", "Service Providers and Infrastructure", "Connected Applications and Integrations", "AI-Assisted Features and Habibi", "Data Security", "Data Retention", "International Data Transfers", "Privacy Rights", "Children's Privacy", "Changes to This Policy", "Contact Information"],
  "data-removal": ["Request Data Removal", "What Information Can Be Removed?", "Who Can Submit a Request?", "How the Process Works", "Verification and Identity Confirmation", "What Happens After a Request?", "Processing Time", "Information That May Need to Be Retained", "Backups and Third-Party Providers", "Contact Our Privacy Team"],
  terms: ["Agreement to These Terms", "About UAEGTM", "Eligibility", "Account Registration", "Workspace Accounts", "User Roles and Permissions", "Acceptable Use", "Business Data and Database Access", "Contact Information and Data Usage", "Search, Reveals and Exports", "Credits and Credit Consumption", "Pricing and Payments", "Credit Expiration", "Refunds and Disputes", "Third-Party Integrations", "AI-Assisted Features", "Intellectual Property", "Customer Responsibilities", "Service Availability", "Account Restrictions and Suspension", "Termination", "Limitation of Liability", "Indemnification", "Changes to the Service", "Governing Law and Dispute Resolution", "Contact Information"],
  refunds: ["Our Refund Policy", "Credit Purchases", "When a Refund May Be Requested", "Duplicate Payments", "Failed or Incomplete Transactions", "Incorrect Charges", "Technical Problems", "Refund Requests", "Review and Processing", "Disputed Transactions", "Credit Adjustments", "Contact Support"],
  gdpr: ["GDPR and UAEGTM", "When GDPR May Apply", "Categories of Personal Data", "Purposes of Processing", "Legal Bases for Processing", "Data Subject Rights", "Access Requests", "Rectification Requests", "Erasure Requests", "Restriction of Processing", "Data Portability", "Objection to Processing", "Automated Decision-Making", "International Data Transfers", "Retention", "How to Submit a Request", "Identity Verification", "Complaints and Supervisory Authorities", "Contact"],
  ccpa: ["California Privacy Rights", "Categories of Personal Information", "How Information Is Used", "Disclosure and Sharing", "Sale or Sharing of Personal Information", "California Consumer Rights", "Right to Know", "Right to Delete", "Right to Correct", "Right to Opt Out", "Sensitive Personal Information", "Verification Process", "Authorised Agents", "Non-Discrimination", "How to Submit a Request", "Contact"],
  "can-spam": ["Understanding CAN-SPAM", "How CAN-SPAM Relates to UAEGTM", "Responsibilities of Email Senders", "Accurate Sender Information", "Honest Subject Lines", "Commercial Email Identification", "Physical Postal Address", "Unsubscribe Requirements", "Processing Opt-Out Requests", "Third-Party Email Marketing", "Customer Responsibilities", "Reporting Misuse", "Contact"],
};
const pages = LEGAL_PAGES.filter((p) => p.body);
const blocksOf = (body: string) => parse(fill(body, SAMPLE));
const linksIn = (blocks: Block[]) => JSON.stringify(blocks).match(/"href":"([^"]+)"/g)?.map((m) => m.slice(8, -1)) ?? [];

describe("legal pages (C-138)", () => {
  it("has the eight pages at the brief's routes, each with a route file and inventory copy", () => {
    expect(LEGAL_PAGES.map((p) => p.path)).toEqual(["/privacy-policy", "/terms", "/refunds", "/data-removal", "/legal/gdpr", "/legal/ccpa", "/legal/can-spam", "/contact"]);
    for (const p of LEGAL_PAGES) {
      expect(existsSync(join(process.cwd(), "src/app", p.path, "page.tsx")), p.path).toBe(true);
      expect(copyFor(p.key).path).toBe(p.path);
    }
  });

  it.each(pages.map((p) => [p.key, p] as const))("%s has every required section, in order", (key, p) => {
    const h2 = blocksOf(p.body!).filter((b) => b.t === "h2").map((b) => (b as { text: string }).text);
    expect(h2).toEqual(REQUIRED[key]);
  });

  it("uses only known live values, and every one has a value or a fallback", () => {
    for (const p of pages) for (const v of placeholders(p.body!)) expect(KNOWN_VALUES.has(v.key), `${p.key}: ${v.key}`).toBe(true);
    for (const p of pages) expect(fill(p.body!, SAMPLE), p.key).not.toContain("(not set)");
  });

  it("links only to pages that exist, anchors on the same page, or the contact address", () => {
    const paths = new Set([...LEGAL_PAGES.map((p) => p.path), "/help", "/pricing"]);
    for (const p of pages) {
      const blocks = blocksOf(p.body!);
      const ids = new Set(blocks.filter((b) => b.t === "h2" || b.t === "h3").map((b) => (b as { id: string }).id));
      for (const href of linksIn(blocks)) {
        if (href.startsWith("mailto:")) expect(href).toBe("mailto:hello@example.com");
        else if (href.startsWith("#")) expect(ids.has(href.slice(1)), `${p.key} ${href}`).toBe(true);
        else expect(paths.has(href), `${p.key} → ${href}`).toBe(true);
      }
    }
  });

  it("cross-links as the brief asks", () => {
    const to = (k: string) => new Set(linksIn(blocksOf(LEGAL_PAGES.find((p) => p.key === k)!.body!)));
    for (const [from, want] of [["privacy-policy", ["/data-removal", "/legal/gdpr", "/legal/ccpa"]], ["data-removal", ["/privacy-policy"]], ["terms", ["/privacy-policy", "/refunds"]], ["refunds", ["/terms", "/contact"]], ["gdpr", ["/privacy-policy", "/data-removal"]], ["ccpa", ["/privacy-policy", "/data-removal"]], ["can-spam", ["/contact"]]] as const)
      for (const w of want) expect(to(from).has(w), `${from} → ${w}`).toBe(true);
  });

  it("avoids generic AI legal habits, unverified claims and visible placeholders", () => {
    for (const p of pages) {
      const text = plain(blocksOf(p.body!).flatMap((b) => ("c" in b && Array.isArray(b.c) && b.t !== "callout" ? (b.c as never) : [])));
      expect(fill(p.body!, SAMPLE), p.key).not.toMatch(BANNED);
      expect(text).not.toMatch(/\+971|\bP\.?O\.? Box\b/i);
    }
  });

  it("never invents company details: they stay unset until the founder confirms them, and the pages stay out of search", () => {
    expect(Object.values(LEGAL_DETAILS).every((v) => v === null)).toBe(true);
    expect(LEGAL_REVIEWED).toBe(false);
  });
});

describe("contact and removal form validation (C-138)", () => {
  const contact = { form: "contact", name: "Sara Mansour", email: "Sara@Example.com", enquiry: "billing", subject: "Receipt for my order", message: "Could you send the receipt again please?" };
  const removal = { form: "removal", name: "Omar Haddad", email: "omar@example.com", requestType: "remove_person", recordEmail: "", recordPhone: "", recordUrl: "", company: "", country: "UAE", message: "Please remove my profile from UAEGTM.", authority: true };

  it("accepts a complete message and normalises it", () => {
    const v = validate(contact);
    expect(v.ok && v.m).toMatchObject({ form: "contact", email: "sara@example.com", enquiry: "billing" });
    expect(validate(removal).ok).toBe(true);
  });

  it("names each missing or invalid field", () => {
    const v = validate({ form: "contact", name: "", email: "nope", enquiry: "x", subject: "", message: "short" });
    expect(!v.ok && v.errors.map((e) => e.field).sort()).toEqual(["email", "enquiry", "message", "name", "subject"]);
    const r = validate({ ...removal, requestType: "nuke", recordEmail: "bad", recordPhone: "abc", recordUrl: "http://x", authority: false });
    expect(!r.ok && r.errors.map((e) => e.field).sort()).toEqual(["authority", "recordEmail", "recordPhone", "recordUrl", "requestType"]);
    expect(validate({ form: "other" }).ok).toBe(false);
  });

  it("keeps subjects on one line and escapes HTML in the team's email", () => {
    const v = validate({ ...contact, subject: "Hi\r\nBcc: evil@example.com", message: "<script>alert(1)</script> hello there" });
    if (!v.ok) throw new Error("expected valid");
    const mail = composeEmail(v.m);
    expect(mail.subject).not.toMatch(/[\r\n]/);
    expect(mail.html).not.toContain("<script>");
    expect(mail.html).toContain("&lt;script&gt;");
    expect(mail.text).toContain("Billing and payments");
  });
});
