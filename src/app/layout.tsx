import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "UAEGTM — Market intelligence for the UAE",
  description:
    "UAEGTM is building B2B, local business and creator intelligence for the UAE. Coming soon.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
