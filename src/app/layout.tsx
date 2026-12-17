import type { Metadata } from "next";
import { ToastProvider } from "@/components/ui";
import { plexMono, plexSans } from "./fonts";
import "./globals.css";

const description = "UAEGTM is building B2B, local business and creator intelligence for the UAE. Coming soon.";

// Icons: src/app/favicon.ico, icon.svg (follows light/dark tabs) and apple-icon.png are picked up by Next.js.
export const metadata: Metadata = {
  metadataBase: new URL("https://uaegtm.com"),
  title: "UAEGTM — Market intelligence for the UAE",
  description,
  openGraph: {
    type: "website",
    siteName: "UAEGTM",
    title: "UAEGTM — Market intelligence for the UAE",
    description,
    images: [{ url: "/brand/og-image.png", width: 1200, height: 630, alt: "UAEGTM: sales and market intelligence for the UAE" }],
  },
  twitter: { card: "summary_large_image", images: ["/brand/og-image.png"] },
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
