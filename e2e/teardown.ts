import { existsSync, readFileSync, rmSync } from "node:fs";
import path from "node:path";

// Playwright stops the local Worker with a hard kill, so e2e/serve.mjs can't clean up after itself.
// Deletes only files the e2e server generated; a real .dev.vars is never touched.
export default function teardown() {
  const root = path.resolve(__dirname, "..");
  const devVars = path.join(root, ".dev.vars");
  if (existsSync(devVars) && readFileSync(devVars, "utf8").startsWith("# e2e only")) rmSync(devVars);
  rmSync(path.join(__dirname, ".auth.json"), { force: true });
  rmSync(path.join(root, ".wrangler-e2e.json"), { force: true });
}
