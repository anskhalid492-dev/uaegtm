import { pageMetadata, renderIndex } from "@/lib/marketing/product-route";

// Index of every professionals page (C-114), linked from the menu's "View all" link.
export const metadata = pageMetadata("professionals");
export default function Page() {
  return renderIndex("professionals");
}
