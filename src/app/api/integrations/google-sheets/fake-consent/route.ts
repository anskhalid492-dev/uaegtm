// Local end-to-end tests ONLY: stands in for Google's consent screen and file picker. Refuses in every
// deployed environment (isFake needs E2E_MODE=local, a non-production APP_ENV and a localhost URL).
import { json } from "@/lib/http";
import { isFake } from "@/lib/integrations/google/client";
import { sheetsEnv } from "@/lib/integrations/google/env";
import { fakeConsent, fakeExisting, fakeSetFailures } from "@/lib/integrations/google/fake";
import { appOrigin } from "@/lib/mcp/oauth";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const env = await sheetsEnv();
  if (!isFake(env)) return json({ error: "Not found" }, 404);
  const url = new URL(request.url);
  // Test setup hooks (same local-only guard).
  if (url.searchParams.get("setup") === "existing") return json({ id: fakeExisting(url.searchParams.get("title") ?? "Existing", [["Name", "Note"], ["Example row", "kept"]]) });
  if (url.searchParams.get("setup") === "fail") {
    fakeSetFailures(Number(url.searchParams.get("n") ?? "1"));
    return json({ ok: true });
  }
  return new Response(null, { status: 303, headers: { location: fakeConsent(appOrigin(env), url) } });
}
