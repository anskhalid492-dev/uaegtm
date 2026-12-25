import type { Metadata } from "next";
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
    <div className="mx-auto max-w-[1280px]">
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
