import { legalMetadata, renderLegal } from "@/lib/legal/route";

// Legal page (C-138). Read fresh: the contact address, prices and expiry come from the database.
export const dynamic = "force-dynamic";
export const metadata = legalMetadata("data-removal");
export default function Page() {
  return renderLegal("data-removal");
}
