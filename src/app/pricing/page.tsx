import { pageMetadata, renderPricing } from "@/lib/marketing/product-route";

// Public pricing page (C-127). Read fresh on every request: prices, add-ons, expiry and the trial are edited in
// the admin and must show at once, exactly as checkout will charge them.
export const dynamic = "force-dynamic";
export const metadata = pageMetadata("pricing");
export default function Page() {
  return renderPricing();
}
