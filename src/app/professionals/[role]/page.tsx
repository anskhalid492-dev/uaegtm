import { notFound } from "next/navigation";
import { pageMetadata, professionalKey, professionalSlugs, renderProfessional } from "@/lib/marketing/product-route";

// Professional landing pages (C-105 phase 3): only the roles in the site map; anything else is a 404.
export const dynamicParams = false;
export const generateStaticParams = professionalSlugs;

type Props = { params: Promise<{ role: string }> };
export async function generateMetadata({ params }: Props) {
  const key = professionalKey((await params).role);
  return key ? pageMetadata(key) : {};
}
export default async function Page({ params }: Props) {
  const key = professionalKey((await params).role);
  if (!key) notFound();
  return renderProfessional(key);
}
