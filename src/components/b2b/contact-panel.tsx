// Server part of a profile's contact details: masked or unlocked values computed on the server
// (src/lib/b2b/reveals.ts), plus the reveal controls when reveals may run here. If the reveal
// dependencies are unavailable, only presence ("on file") is shown: fail closed, never a value.
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { gate, getAccess } from "@/lib/access/settings";
import { revealDepsFor } from "@/lib/b2b/reveal-env";
import { contactFieldViews, type FieldView } from "@/lib/b2b/reveals";
import type { Db } from "@/lib/db/types";
import { ContactFields } from "./reveal";

export async function ContactPanelFields({ core, workspaceId, refId, labels, fallback }: { core: Db; workspaceId: string; refId: string; labels: Record<string, string>; fallback: React.ReactNode }) {
  let views: FieldView[] | null = null;
  let enabled = false;
  try {
    const deps = await revealDepsFor(core);
    const { env } = await getCloudflareContext({ async: true });
    enabled = gate("reveals", await getAccess(core), (env as unknown as { APP_ENV?: string }).APP_ENV).ok;
    views = await contactFieldViews(deps, workspaceId, refId);
  } catch {
    views = null;
  }
  if (!views) return <>{fallback}</>;
  return <ContactFields workspaceId={workspaceId} refId={refId} views={views} enabled={enabled} labels={labels} />;
}
