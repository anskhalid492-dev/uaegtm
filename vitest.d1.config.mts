import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Runs the credit integrity tests against the real D1 engine (local workerd/miniflare via
// Wrangler's getPlatformProxy), with the same migrations the build applies. Separate from the
// fast unit run because it starts the Cloudflare runtime. `npm run test:d1`; runs in CI.
export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: { include: ["src/**/*.d1.test.ts"], environment: "node", testTimeout: 60_000, hookTimeout: 120_000 },
});
