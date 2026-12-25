import { getCloudflareContext } from "@opennextjs/cloudflare";
import { redirect } from "next/navigation";
import { siteHome } from "@/lib/hosts";

// Old in-app documentation addresses (C-81) open the Help Center article that replaced them.
const MOVED: Record<string, string> = {
  "getting-started": "your-first-prospecting-workflow",
  "search-and-filters": "how-uaegtm-search-works",
  habibi: "introducing-habibi-ai",
  "reveals-and-credits": "understanding-contact-reveals",
  "email-verification": "understanding-contact-reveals",
  lists: "creating-and-managing-business-lists",
  exports: "how-csv-exports-work",
  "team-and-roles": "understanding-workspace-roles",
  settings: "managing-workspace-settings",
  privacy: "how-to-request-data-removal",
};

export const dynamic = "force-dynamic";
export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { env } = await getCloudflareContext({ async: true });
  const to = MOVED[(await params).slug];
  redirect(`${siteHome(env).replace(/\/$/, "")}/help${to ? `/articles/${to}` : ""}`);
}
