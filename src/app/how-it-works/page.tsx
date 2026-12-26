import { pageMetadata, renderHow } from "@/lib/marketing/product-route";

// How UAEGTM works as its own page (C-146), linked from the Resources menu and the footer.
export const metadata = pageMetadata("how");
export default function Page() {
  return renderHow();
}
