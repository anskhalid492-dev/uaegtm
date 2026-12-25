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
