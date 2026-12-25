import { getCloudflareContext } from "@opennextjs/cloudflare";
import { redirect } from "next/navigation";
import { siteHome } from "@/lib/hosts";

// The in-app documentation merged into the public Help Center (founder, 2026-12-25): the app's Help opens it.
export const dynamic = "force-dynamic";
export default async function Page() {
  const { env } = await getCloudflareContext({ async: true });
  redirect(`${siteHome(env).replace(/\/$/, "")}/help`);
}
