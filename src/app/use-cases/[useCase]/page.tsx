import { notFound } from "next/navigation";
import { pageMetadata, renderUseCase, caseKey, caseSlugs } from "@/lib/marketing/product-route";

// Use case landing pages (C-126): only the use cases in the site map; anything else is a 404.
export const dynamicParams = false;
export const generateStaticParams = caseSlugs;

type Props = { params: Promise<{ useCase: string }> };
export async function generateMetadata({ params }: Props) {
  const key = caseKey((await params).useCase);
  return key ? pageMetadata(key) : {};
}
export default async function Page({ params }: Props) {
  const key = caseKey((await params).useCase);
  if (!key) notFound();
  return renderUseCase(key);
}
