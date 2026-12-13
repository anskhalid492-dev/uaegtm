// Server-only: the signed-in customer for this request, or null. Never grants admin access.
import { headers } from "next/headers";
import { getAuth } from "./server";

export async function getCustomerSession() {
  const h = await headers();
  const host = h.get("host");
  const proto = h.get("x-forwarded-proto") ?? "https";
  const auth = await getAuth(host ? `${proto}://${host}` : undefined);
  if (!auth) return { configured: false as const, session: null };
  const session = await auth.api.getSession({ headers: h }).catch(() => null);
  return { configured: true as const, session, auth };
}
