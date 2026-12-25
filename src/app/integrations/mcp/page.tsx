import { pageMetadata, renderMcp } from "@/lib/marketing/product-route";

// Public mcp page (founder brief, 2026-12-25). Statuses come from src/lib/marketing/integrations.ts.
export const metadata = pageMetadata("mcp");
export default function Page() {
  return renderMcp();
}
