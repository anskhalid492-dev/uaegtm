import { notFound } from "next/navigation";
import { competitorFor } from "@/lib/marketing/compare";
import { pageMetadata, renderCompare } from "@/lib/marketing/product-route";

// Competitor comparison pages (C-136): only the five competitors in compare.ts; anything else is a 404.
// Read fresh on every request so UAEGTM's prices match /pricing and checkout.
export const dynamic = "force-dynamic";

type Props = { params: Promise<{ competitor: string }> };
export async function generateMetadata({ params }: Props) {
  const c = competitorFor((await params).competitor);
  return c ? pageMetadata(c.key) : {};
}
export default async function Page({ params }: Props) {
  const { competitor } = await params;
  if (!competitorFor(competitor)) notFound();
  return renderCompare(competitor);
}
