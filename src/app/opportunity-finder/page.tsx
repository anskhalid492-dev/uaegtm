import { pageMetadata, renderOpportunity } from "@/lib/marketing/product-route";

// Opportunity Finder marketing page (C-120). The product itself lives in the app at /app/opportunities.
export const metadata = pageMetadata("opportunity");
export default function Page() {
  return renderOpportunity();
}
