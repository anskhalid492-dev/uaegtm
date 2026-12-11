import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "UAE GTM — B2B sales intelligence for the UAE",
  description:
    "Verified UAE company and decision-maker data: emirate, free zone, mainland licence and hiring signals for B2B sales teams.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
