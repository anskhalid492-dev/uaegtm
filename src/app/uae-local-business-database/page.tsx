import { productMetadata, renderProduct } from "@/lib/marketing/product-route";

export const metadata = productMetadata("local");
export default function Page() {
  return renderProduct("local");
}
