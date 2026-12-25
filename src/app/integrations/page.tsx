import { pageMetadata, renderIntegrations } from "@/lib/marketing/product-route";

// Public integrations page (founder brief, 2026-12-25). Statuses come from src/lib/marketing/integrations.ts.
export const metadata = pageMetadata("integrations");
export default function Page() {
  return renderIntegrations();
}
