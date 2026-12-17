// All customer workspace actions (C-41). Checks: same origin, signed in, launch controls
// (session reader), then the action's own membership/role/status checks in src/lib/workspaces.
import { json, readJson } from "@/lib/http";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { revealDepsFor } from "@/lib/b2b/reveal-env";
import { billingDeps, returnOrigin, type BillingEnv } from "@/lib/billing/env";
import { existsIn } from "@/lib/lists/exists";
import { privacyGuard, searchEnv } from "@/lib/search/env";
import { runAction } from "@/lib/workspaces/actions";
import { requireCustomerApi, sendInvitationEmail } from "@/lib/workspaces/server";

export async function POST(request: Request) {
  const c = await requireCustomerApi(request);
  if (!c.ok) return c.response;
  const body = await readJson(request);
  try {
    const r = await runAction(c.core, c.actor, body, {
      controls: c.controls,
      sessionCreatedAt: c.session.session.createdAt,
      sendInvitation: sendInvitationEmail,
      // Only list actions need the product databases and the privacy check (fails closed).
      listsExists: async () => {
        const env = await searchEnv();
        const guard = await privacyGuard(env);
        return existsIn({ b2b: env.B2B_DB, local: env.LOCAL_DB, guard });
      },
      // Reveals: everything is checked on the server (switches, environment, real data, suppression).
      revealDeps: () => revealDepsFor(c.core),
      // Billing: test mode only; the success/cancel pages use the configured app URL.
      billing: async () => {
        const { env } = await getCloudflareContext({ async: true });
        const be = env as unknown as BillingEnv;
        return { deps: { ...billingDeps(be), core: c.core }, origin: returnOrigin(be, request) };
      },
    });
    if (r.ok) return json(r);
    const extra = r as { code?: string; quote?: unknown };
    return json({ error: r.error, ...(extra.code ? { code: extra.code } : {}), ...(extra.quote ? { quote: extra.quote } : {}) }, r.status);
  } catch (e) {
    console.error("workspace action failed", { action: (body as { action?: unknown })?.action, error: String((e as Error)?.message ?? e).slice(0, 200) });
    return json({ error: "Something went wrong. Try again." }, 500);
  }
}
