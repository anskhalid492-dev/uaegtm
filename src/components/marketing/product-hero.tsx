// Product page hero (C-108/C-109, unified C-113): one layout on all four product pages. Breadcrumb, the
// inventory H1 with one Olive Forest highlight, the tagline and two buttons, centred, above the app's search
// screens as a tabbed screenshot (app-shot.tsx) that opens on the page's own record type. The screenshot
// sits across a cream-to-white seam into the next (white) section.
import { ArrowRight } from "lucide-react";
import { cx } from "@/components/ui";
import type { ShotKind } from "@/lib/marketing/app-shots";
import type { FunnelContent } from "@/lib/marketing/funnel";
import type { PageCopy } from "@/lib/marketing/inventory";
import { AppShot } from "./app-shot";
import { Breadcrumbs, Painted, WRAP } from "./kit";

const OPENS_ON: Record<string, ShotKind> = { b2b: "companies", companies: "companies", local: "local", people: "people" };

export function ProductHero({ f, copy, crumb, signUp }: { f: FunnelContent; copy: PageCopy; crumb: string; signUp: string }) {
  return (
    <section className="relative pt-10 md:pt-14">
      <div aria-hidden className="absolute inset-x-0 bottom-0 h-40 bg-white md:h-56" />
      <div className={cx(WRAP, "relative text-center")}>
        <div className="flex justify-center"><Breadcrumbs items={[{ label: "Home", href: "/" }, { label: crumb }]} /></div>
        <h1 className="display mx-auto mt-6 max-w-[22ch] text-balance text-[38px] leading-[1.05] sm:text-[48px] lg:text-[56px]">
          {/* "shop-front" keeps its hyphen on one line */}
          <Painted text={copy.h1.replace("shop-front", "shop\u2011front")} mark={f.mark} />
        </h1>
        <p className="mx-auto mt-5 max-w-[38rem] text-[17px] leading-8 text-cream-muted md:text-lg">{copy.tagline}</p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <a href={signUp} className="pill pill-olive pill-lg">{copy.cta}<ArrowRight size={17} aria-hidden /></a>
          <a href="#sample" className="pill pill-light pill-lg">{f.sampleCta}</a>
        </div>
        <div className="hero-rise mx-auto mt-12 max-w-[1140px] text-left md:mt-14"><AppShot initial={OPENS_ON[f.key] ?? "companies"} /></div>
      </div>
    </section>
  );
}
