import path from "node:path";
import { defineConfig } from "@playwright/test";

const root = path.resolve(__dirname, "..");

// End-to-end tests against a local Worker (e2e/serve.mjs). Run: npm run e2e
// Set E2E_CHROME to use an installed Chrome instead of Playwright's Chromium.
export default defineConfig({
  testDir: ".",
  testIgnore: ["domains.spec.ts"], // separate-address tests run with their own server: npm run e2e:domains
  globalTeardown: "./teardown.ts",
  timeout: 180_000,
  expect: { timeout: 60_000 },
  workers: 1,
  fullyParallel: false,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["list"]] : "list",
  use: {
    baseURL: "http://localhost:8799",
    trace: "retain-on-failure",
    acceptDownloads: true,
    // Colour transitions (e.g. the active sidebar link) let the accessibility check sample an
    // in-between colour right after navigation. The app turns them off for reduced motion.
    reducedMotion: "reduce",
    launchOptions: process.env.E2E_CHROME ? { executablePath: process.env.E2E_CHROME, args: ["--no-sandbox"] } : {},
  },
  webServer: {
    command: "node e2e/serve.mjs",
    cwd: root,
    url: "http://localhost:8799/api/health",
    timeout: 240_000,
    reuseExistingServer: false,
    stdout: "ignore",
    stderr: "pipe",
  },
});
