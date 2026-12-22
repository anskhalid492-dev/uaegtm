import { notFound } from "next/navigation";
import { industryKey, industrySlugs, pageMetadata, renderIndustry } from "@/lib/marketing/product-route";

// Industry landing pages (C-105 phase 2): only the industries in the site map; anything else is a 404.
export const dynamicParams = false;
export const generateStaticParams = industrySlugs;

type Props = { params: Promise<{ industry: string }> };
export async function generateMetadata({ params }: Props) {
  const key = industryKey((await params).industry);
  return key ? pageMetadata(key) : {};
}
export default async function Page({ params }: Props) {
  const key = industryKey((await params).industry);
  if (!key) notFound();
  return renderIndustry(key);
}
