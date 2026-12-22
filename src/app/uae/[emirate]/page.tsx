import { notFound } from "next/navigation";
import { locationKey, locationSlugs, pageMetadata, renderLocation } from "@/lib/marketing/product-route";

// Emirate landing pages (C-105 phase 4): only the seven emirates; anything else is a 404.
export const dynamicParams = false;
export const generateStaticParams = locationSlugs;

type Props = { params: Promise<{ emirate: string }> };
export async function generateMetadata({ params }: Props) {
  const key = locationKey((await params).emirate);
  return key ? pageMetadata(key) : {};
}
export default async function Page({ params }: Props) {
  const key = locationKey((await params).emirate);
  if (!key) notFound();
  return renderLocation(key);
}
