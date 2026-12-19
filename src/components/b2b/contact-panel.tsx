// Server part of a profile's contact details: masked or unlocked values computed on the server
// (src/lib/b2b/reveals.ts), plus the reveal controls when reveals may run here. If the reveal
// dependencies are unavailable, only presence ("on file") is shown: fail closed, never a value.
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { gate, getAccess } from "@/lib/access/settings";
import { revealDepsFor } from "@/lib/b2b/reveal-env";
import { contactFieldViews, type FieldView } from "@/lib/b2b/reveals";
import { currentPrice } from "@/lib/credits/prices";
import type { Db } from "@/lib/db/types";
import { ContactFields } from "./reveal";

export type ContactState = { views: FieldView[]; enabled: boolean; costs: Partial<Record<"email" | "phone", number>> } | null;

/** The contact fields for a record as this workspace may see them, plus the current price per field. Null = unavailable (fail closed). */
export async function loadContactState(core: Db, workspaceId: string, refId: string): Promise<ContactState> {
  try {
    const deps = await revealDepsFor(core);
    const { env } = await getCloudflareContext({ async: true });
    const enabled = gate("reveals", await getAccess(core), (env as unknown as { APP_ENV?: string }).APP_ENV).ok;
    const [views, email, phone] = await Promise.all([contactFieldViews(deps, workspaceId, refId), currentPrice(core, "b2b.email_reveal"), currentPrice(core, "b2b.phone_reveal")]);
    const costs: Partial<Record<"email" | "phone", number>> = {};
    if (email?.price.enabled) costs.email = email.price.credits;
    if (phone?.price.enabled) costs.phone = phone.price.credits;
    return { views, enabled, costs };
  } catch {
    return null;
  }
}

export async function ContactPanelFields({ core, workspaceId, refId, labels, fallback, state }: { core: Db; workspaceId: string; refId: string; labels: Record<string, string>; fallback: React.ReactNode; state?: ContactState }) {
  const s = state === undefined ? await loadContactState(core, workspaceId, refId) : state;
  if (!s) return <>{fallback}</>;
  return <ContactFields workspaceId={workspaceId} refId={refId} views={s.views} enabled={s.enabled} labels={labels} costs={s.costs} />;
}
