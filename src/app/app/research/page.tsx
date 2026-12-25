import type { Metadata } from "next";
import { Sparkles } from "lucide-react";
import { Icon } from "@/components/ui";
import { aiEnv, loadVocabulary } from "@/lib/ai/env";
import { getAiSettings, habibiEnabled } from "@/lib/ai/settings";
import { getResearch, listResearch } from "@/lib/habibi/research-store";
import { requireActiveWorkspacePage } from "@/lib/workspaces/server";
import { ResearchWorkspace } from "./research-workspace";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Habibi research · UAEGTM" };

// Habibi Research Assistant (founder brief, 2026-12-24): describe what you sell, get suggested UAE business
// audiences, review them, and open real searches. Saved research is private to its author in this workspace.
export default async function ResearchPage({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  const { core, context, actor } = await requireActiveWorkspacePage();
  const ws = context.workspace.id;
  const sp = await searchParams;
  const [ai, saved, vocab] = await Promise.all([getAiSettings(core), listResearch(core, ws, actor.userId), aiEnv().then(loadVocabulary)]);
  const open = sp.id && /^[A-Za-z0-9-]{1,64}$/.test(sp.id) ? await getResearch(core, ws, actor.userId, sp.id) : null;
  return (
    <div className="mx-auto max-w-[1240px]">
      <header className="mb-6 flex items-start gap-4">
        <span aria-hidden className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-forest text-white"><Icon icon={Sparkles} className="h-6 w-6" /></span>
        <div>
          <h1 className="text-[26px] font-bold leading-tight tracking-[-0.02em] text-ink">Tell Habibi what you sell. Discover who to target.</h1>
          <p className="mt-1 max-w-[46rem] text-[14.5px] text-muted">Describe your product or service, and Habibi will suggest relevant UAE business audiences and build a targeting plan you can turn into real searches.</p>
        </div>
      </header>
      <ResearchWorkspace
        key={open?.id ?? "new"}
        workspaceId={ws}
        enabled={habibiEnabled(ai)}
        emirates={vocab.emirates}
        saved={saved.map((s) => ({ id: s.id, title: s.title, updatedAt: s.updatedAt, profile: !!s.profile }))}
        initial={open ? { id: open.id, prompt: open.prompt, title: open.title, report: open.report, profile: open.profile } : null}
      />
    </div>
  );
}
