import type { NextConfig } from "next";
import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";

// Cache Components is left off: OpenNext on Cloudflare doesn't fully support it yet.
const nextConfig: NextConfig = {
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  // The old FAQ (homepage #faq, and the /faq and /faqs addresses people link to) became the Help Center
  // (founder, 2026-12-25). Permanent, so search engines move their signals to /help.
  // The Blog editor shows its draft preview in a frame (C-141). Every other page refuses framing (security
  // headers); this one allows its own origin only. The page itself still needs the admin session.
  async headers() {
    return [{ source: "/admin/blog-preview/:id*", headers: [{ key: "X-Frame-Options", value: "SAMEORIGIN" }, { key: "Content-Security-Policy", value: "frame-ancestors 'self'; base-uri 'self'; object-src 'none'; form-action 'self'" }] }];
  },
  async redirects() {
    return [
      { source: "/faq", destination: "/help", permanent: true },
      { source: "/faqs", destination: "/help", permanent: true },
      { source: "/faq/:rest*", destination: "/help", permanent: true },
      { source: "/faqs/:rest*", destination: "/help", permanent: true },
    ];
  },
};

export default nextConfig;

initOpenNextCloudflareForDev();
