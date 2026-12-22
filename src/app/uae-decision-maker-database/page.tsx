import { productMetadata, renderProduct } from "@/lib/marketing/product-route";

export const metadata = productMetadata("people");
export default function Page() {
  return renderProduct("people");
}
