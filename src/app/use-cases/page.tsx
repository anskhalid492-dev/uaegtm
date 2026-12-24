import { pageMetadata, renderUseCases } from "@/lib/marketing/product-route";

// Index of every use case page (C-126), linked from the Resources menu.
export const metadata = pageMetadata("use-cases");
export default function Page() {
  return renderUseCases();
}
