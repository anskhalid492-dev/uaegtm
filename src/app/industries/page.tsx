import { pageMetadata, renderIndex } from "@/lib/marketing/product-route";

// Index of every industries page (C-114), linked from the menu's "View all" link.
export const metadata = pageMetadata("industries");
export default function Page() {
  return renderIndex("industries");
}
