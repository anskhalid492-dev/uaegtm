import type { Metadata } from "next";
import { ToastProvider } from "@/components/ui";
import { plexMono, plexSans } from "./fonts";
import "./globals.css";
import { SITE_DEFAULTS as D } from "@/lib/site-defaults";

// Icons: src/app/favicon.ico, icon.svg (follows light/dark tabs) and apple-icon.png are picked up by Next.js.
export const metadata: Metadata = {
  metadataBase: new URL(D.origin),
  title: D.title,
  description: D.description,
  openGraph: {
    type: "website",
    siteName: D.name,
    title: D.title,
    description: D.description,
    images: [{ url: D.ogImage, width: 1200, height: 630, alt: D.ogImageAlt }],
  },
  twitter: { card: "summary_large_image", images: [D.ogImage] },
};

export const viewport = { themeColor: "#FFFFFF" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`h-full antialiased ${plexSans.variable} ${plexMono.variable}`}>
      <body className="min-h-full flex flex-col">
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
