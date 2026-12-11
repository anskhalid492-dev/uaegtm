import { defineCloudflareConfig } from "@opennextjs/cloudflare";

// No incremental cache yet. Add R2 cache later when we need ISR:
// https://opennext.js.org/cloudflare/caching
const config = defineCloudflareConfig({});

export default config;
