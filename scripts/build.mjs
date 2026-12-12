// `npm run build`: the single build entry point used by Cloudflare Workers Builds.
// Order matters:
//   1. quality checks (lint, typecheck, tests): a failure stops here, nothing is deployed
//   2. OpenNext build for the right Wrangler environment
//   3. D1 migrations, only for this build's own environment (see deploy-target.mjs)
// The deploy step runs after this script exits 0, and never runs if it exits non-zero.

import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { migrationArgs, resolveDeployTarget } from "./lib/deploy-target.mjs";

function run(cmd, args, { allowFailure = false } = {}) {
  console.log(`\n$ ${cmd} ${args.join(" ")}`);
  try {
    execFileSync(cmd, args, { stdio: "inherit", env: process.env });
    return true;
  } catch (err) {
    if (allowFailure) {
      console.warn(`(non-fatal) ${cmd} ${args[0]} failed: ${err.message}`);
      return false;
    }
    throw err;
  }
}

const resolution = resolveDeployTarget({
  isWorkersCI: process.env.WORKERS_CI === "1",
  branch: process.env.WORKERS_CI_BRANCH ?? null,
  deployTarget: process.env.DEPLOY_TARGET ?? null,
});

console.log(
  `[build] target=${resolution.target} branch=${process.env.WORKERS_CI_BRANCH ?? "-"} ` +
    `wranglerEnv=${resolution.wranglerEnv ?? "(top-level)"} migrate=${resolution.migrate}`,
);

// 1. Quality gate
run("npm", ["run", "check"]);

// 2. OpenNext build (it calls `npm run build:next` internally)
const envArgs = resolution.wranglerEnv ? ["--env", resolution.wranglerEnv] : [];
run("npx", ["opennextjs-cloudflare", "build", ...envArgs]);

// 3. Migrations for this environment only
const args = migrationArgs(resolution);
if (args) {
  if (resolution.migrate === "development" && !existsSync("wrangler.preview-migrations.jsonc")) {
    throw new Error("wrangler.preview-migrations.jsonc is missing; cannot migrate the development database.");
  }
  if (resolution.migrate === "production") {
    // Record a Time Travel restore point in the build log before changing production.
    run("npx", ["wrangler", "d1", "time-travel", "info", "DB"], { allowFailure: true });
  }
  run("npx", ["wrangler", ...args]);
} else {
  console.log("[build] no remote migrations for this target");
}
