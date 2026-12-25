import { legalMetadata, renderContact } from "@/lib/legal/route";

// Contact page (C-138). ?topic= preselects the form's topic.
export const dynamic = "force-dynamic";
export const metadata = legalMetadata("contact");
type Props = { searchParams: Promise<{ topic?: string }> };
export default async function Page({ searchParams }: Props) {
  const { topic } = await searchParams;
  return renderContact(typeof topic === "string" ? topic.slice(0, 40) : undefined);
}
