import { defineCloudflareConfig } from "@opennextjs/cloudflare";

// No incremental cache yet. Add R2 cache later when we need ISR:
// https://opennext.js.org/cloudflare/caching
const config = {
  ...defineCloudflareConfig({}),
  // `npm run build` runs the OpenNext build (so Cloudflare's default build
  // command works). OpenNext itself must call plain `next build`.
  buildCommand: "npm run build:next",
};

export default config;
