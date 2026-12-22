import { productMetadata, renderProduct } from "@/lib/marketing/product-route";

export const metadata = productMetadata("companies");
export default function Page() {
  return renderProduct("companies");
}
