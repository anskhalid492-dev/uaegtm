import { legalMetadata, renderLegal } from "@/lib/legal/route";

// Legal page (C-138). Read fresh: the contact address, prices and expiry come from the database.
export const dynamic = "force-dynamic";
export const metadata = legalMetadata("privacy-policy");
export default function Page() {
  return renderLegal("privacy-policy");
}
