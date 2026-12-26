// /how-it-works (C-146): the four stages of How UAEGTM works as their own page, with what is free and what uses
// credits, and plain FAQs. Copy in inventory.ts ("how"); the stages are the shared HowItWorks section (C-145).
// No prices (O-03), no counts, no claims beyond what the app does.
import { ArrowRight, Check, Coins } from "lucide-react";
import { Breadcrumbs, breadcrumbLd, Eyebrow, FaqList, faqLd, H2, HomeClosing, JsonLd, Mark, Painted, WRAP, type Faq } from "./kit";
import { HowItWorks } from "./how-it-works";
import { SiteShell } from "./site-shell";
import { copyFor } from "@/lib/marketing/inventory";

const SITE = "https://uaegtm.com";

export const HOW_FREE = ["Searching companies, people and local businesses", "Every filter and the exact counts", "Opening any profile to see what's on file", "Opportunity Finder searches", "Saving records to shared lists"];
export const HOW_CREDITS = ["Revealing a contact detail you choose", "Exporting a selection of records"];

export const HOW_FAQS: Faq[] = [
  { q: "What does it cost to search?", a: "Nothing. Searching, filtering, opening profiles and saving records to lists don't use credits. Credits are spent only when you reveal a contact detail or export records, and you see the cost before you confirm." },
  { q: "Can I see contact details before I pay?", a: "You see whether an email or phone is on file for a record, but the value itself stays hidden until your workspace unlocks it. Once a detail is unlocked, it stays free for your whole workspace." },
  { q: "Which businesses can I find?", a: "UAE companies and the professionals who work at them, and local businesses such as clinics, gyms, salons, restaurants and shops, across all seven emirates." },
  { q: "What does Opportunity Finder show?", a: "Local businesses listed by what their record has and doesn't have, for example a phone on file but no website. A missing website is a gap in the listing we hold, not proof the business needs one, so check before you pitch." },
  { q: "Can my team work in the same account?", a: "Yes. Workspaces have owner, admin and member roles, shared lists, team usage reports and spending limits, so the owner decides who can spend credits." },
  { q: "How do exports work?", a: "Select records, choose which contact details to include and confirm the quote. The file downloads as a CSV, and the same export can be downloaded again free for seven days." },
];

export function HowPage({ app, contactEmail }: { app: string; contactEmail: string }) {
  const copy = copyFor("how");
  const signUp = `${app}/sign-up`;
  return (
    <SiteShell app={app} contactEmail={contactEmail}>
      <JsonLd data={breadcrumbLd([{ name: "Home", url: `${SITE}/` }, { name: "How it works", url: `${SITE}${copy.path}` }])} />
      <JsonLd data={faqLd(HOW_FAQS)} />
      <section className="pb-6 pt-10 md:pt-14">
        <div className={WRAP}>
          <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "How it works" }]} />
          <div className="mx-auto mt-12 max-w-[52rem] text-center">
            <Eyebrow>How it works</Eyebrow>
            <h1 className="display mt-6 text-balance text-[44px] leading-[1.02] text-black md:text-[72px]"><Painted text={copy.h1} mark="a working list." /></h1>
            <p className="mx-auto mt-6 max-w-[40rem] text-[19px] leading-8 text-cream-muted">{copy.tagline}</p>
            <div className="mt-9 flex flex-wrap justify-center gap-3">
              <a href={signUp} className="pill pill-olive pill-lg">{copy.cta}<ArrowRight size={17} aria-hidden /></a>
              <a href="#how" className="pill pill-light pill-lg">See the four stages</a>
            </div>
            <p className="mt-5 text-sm text-cream-muted">{copy.body}</p>
          </div>
        </div>
      </section>

      <HowItWorks href={(p) => `${app}${p}`} signUp={signUp} home={false} title={<>Four stages, <Mark>one list at the end.</Mark></>} />

      <section aria-labelledby="free-title" className="bg-white py-20 md:py-28">
        <div className={WRAP}>
          <div className="max-w-[44rem]">
            <Eyebrow>Free and paid</Eyebrow>
            <h2 id="free-title" className={`${H2} mt-5 text-balance`}>Research for free. <Mark>Pay for the contacts you use.</Mark></h2>
          </div>
          <div className="mt-12 grid gap-5 md:grid-cols-[1.3fr_1fr]">
            <div className="rounded-3xl border border-black/10 bg-cream p-7 md:p-9">
              <h3 className="text-[20px] font-semibold text-black">Free, as much as you need</h3>
              <ul className="mt-5 space-y-3">
                {HOW_FREE.map((f) => <li key={f} className="flex gap-3 text-[16px] leading-7 text-black/85"><Check size={18} aria-hidden className="mt-1 shrink-0 text-olive" strokeWidth={3} />{f}</li>)}
              </ul>
            </div>
            <div className="rounded-3xl bg-olive p-7 text-cream md:p-9">
              <h3 className="flex items-center gap-2 text-[20px] font-semibold"><Coins size={20} aria-hidden className="text-sage" />Uses credits</h3>
              <ul className="mt-5 space-y-3">
                {HOW_CREDITS.map((f) => <li key={f} className="flex gap-3 text-[16px] leading-7 text-cream/90"><Check size={18} aria-hidden className="mt-1 shrink-0 text-sage" strokeWidth={3} />{f}</li>)}
              </ul>
              <p className="mt-6 text-[15px] leading-7 text-cream/80">The cost is shown before anything is charged, and a detail your workspace has already unlocked is free from then on.</p>
              <a href="/pricing" className="pill pill-sage mt-7">See credit pricing<ArrowRight size={16} aria-hidden /></a>
            </div>
          </div>
        </div>
      </section>

      <section aria-labelledby="how-faq" className="py-20 md:py-28">
        <div className={`${WRAP} grid gap-10 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]`}>
          <div>
            <Eyebrow>Questions</Eyebrow>
            <h2 id="how-faq" className={`${H2} mt-5 text-balance`}>Before you <Mark>start searching.</Mark></h2>
            <p className="mt-5 max-w-[26rem] text-[17px] leading-8 text-cream-muted">More in the <a href="/help" className="font-semibold text-black underline underline-offset-4">Help Center</a>.</p>
          </div>
          <FaqList items={HOW_FAQS} />
        </div>
      </section>

      <HomeClosing signUp={signUp} mail={`mailto:${contactEmail}`} />
    </SiteShell>
  );
}
