import { pageMetadata, renderIndex } from "@/lib/marketing/product-route";

// Index of every locations page (C-114), linked from the menu's "View all" link.
export const metadata = pageMetadata("locations");
export default function Page() {
  return renderIndex("locations");
}
