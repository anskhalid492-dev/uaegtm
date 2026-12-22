import { productMetadata, renderProduct } from "@/lib/marketing/product-route";

export const metadata = productMetadata("b2b");
export default function Page() {
  return renderProduct("b2b");
}
