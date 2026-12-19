import Link from "next/link";
import { ArrowRight, ListChecks } from "lucide-react";
import { Icon } from "@/components/ui";

/** Shown on Home and in Settings to people who skipped setup, so they can finish it later. */
export function FinishSetup({ step }: { step: number }) {
  return (
    <aside aria-label="Setup" className="flex flex-wrap items-center gap-3 rounded-lg border border-mint-line bg-mint px-4 py-3">
      <span aria-hidden className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-white text-forest ring-1 ring-mint-line">
        <Icon icon={ListChecks} className="h-[18px] w-[18px]" />
      </span>
      <p className="min-w-0 flex-1 text-[15px]">
        <span className="font-semibold">Your setup isn&rsquo;t finished.</span> <span className="text-muted">You stopped at step {Math.min(step, 5)} of 5. Everything you entered is saved.</span>
      </p>
      <Link href="/onboarding" className="inline-flex h-9 items-center gap-1.5 rounded-md bg-forest px-3.5 text-sm font-semibold text-white hover:bg-forest-hover">
        Finish setting up
        <Icon icon={ArrowRight} className="h-4 w-4" />
      </Link>
    </aside>
  );
}
