import { defineConfig } from "@playwright/test";
import base from "./playwright.config";

// Separate-address tests (C-96): the same local Worker, started with the production split on
// *.localhost (e2e/serve.mjs, E2E_DOMAINS=1). Run: npm run e2e:domains
export default defineConfig({
  ...base,
  testIgnore: [],
  testMatch: ["domains.spec.ts"],
  use: { ...base.use, baseURL: "http://app.localhost:8799" },
  webServer: { ...(base.webServer as object), command: "E2E_DOMAINS=1 node e2e/serve.mjs" } as typeof base.webServer,
});
