// Decides which environment a build belongs to and which database it may migrate.
// This is the safety gate that keeps preview/staging builds away from production.
//
// Inputs come from Cloudflare Workers Builds:
//   WORKERS_CI=1            set on every Workers Builds run
//   WORKERS_CI_BRANCH       the git branch being built
//   DEPLOY_TARGET           build variable we set per Worker ("production" | "staging")
//
// Rules:
//   - Outside Workers Builds (laptop, GitHub Actions): never touch remote databases.
//   - production: only the `main` branch, only on the production Worker. Anything else fails the build.
//   - staging Worker + `staging` branch: migrate the staging database.
//   - staging Worker + any other branch: it's a development Preview, so migrate the development database.

/**
 * @typedef {"local" | "production" | "staging" | "development"} Target
 * @typedef {{ target: Target, wranglerEnv: string | null, migrate: "none" | "production" | "staging" | "development" }} Resolution
 */

export const PRODUCTION_BRANCH = "main";
export const STAGING_BRANCH = "staging";

/**
 * @param {{ isWorkersCI: boolean, branch?: string | null, deployTarget?: string | null }} input
 * @returns {Resolution}
 */
export function resolveDeployTarget({ isWorkersCI, branch, deployTarget }) {
  if (!isWorkersCI) {
    return { target: "local", wranglerEnv: null, migrate: "none" };
  }

  const target =
    (deployTarget && deployTarget.trim()) ||
    (branch === PRODUCTION_BRANCH ? "production" : null);

  if (!target) {
    throw new Error(
      `Refusing to build branch "${branch}" without a DEPLOY_TARGET build variable. ` +
        `Non-production branches must be built by the staging Worker (DEPLOY_TARGET=staging).`,
    );
  }

  if (target === "production") {
    if (branch !== PRODUCTION_BRANCH) {
      throw new Error(
        `Refusing to build branch "${branch}" on the production Worker. ` +
          `Only "${PRODUCTION_BRANCH}" may build against production resources. ` +
          `Disable non-production branch builds on the production Worker.`,
      );
    }
    return { target: "production", wranglerEnv: null, migrate: "production" };
  }

  if (target === "staging") {
    if (branch === STAGING_BRANCH) {
      return { target: "staging", wranglerEnv: "staging", migrate: "staging" };
    }
    return { target: "development", wranglerEnv: "staging", migrate: "development" };
  }

  throw new Error(`Unknown DEPLOY_TARGET "${target}". Expected "production" or "staging".`);
}

/**
 * Databases migrated per environment: core + one per intelligence product.
 * The identity database (ADR-0009) exists on staging only until Phase 3 is
 * approved for production. Development (previews) uses uaegtm-dev-identity-db.
 */
export const DATABASES = {
  production: ["DB", "B2B_DB", "LOCAL_DB"],
  // The Phase 3.2 benchmark databases (BENCH_*) no longer receive migrations (2026-12-16): their
  // measurements are done and they are deleted after the report; local 0010 would rewrite 1M rows.
  staging: ["DB", "B2B_DB", "LOCAL_DB", "IDENTITY_DB"],
  development: ["DB", "B2B_DB", "LOCAL_DB", "IDENTITY_DB"],
};

/**
 * The wrangler commands applying D1 migrations for a resolution: one per database
 * of that environment, and never a database of another environment.
 * @param {Resolution} r
 * @returns {string[][] | null}
 */
export function migrationCommands(r) {
  switch (r.migrate) {
    case "production":
      return DATABASES.production.map((db) => ["d1", "migrations", "apply", db, "--remote"]);
    case "staging":
      return DATABASES.staging.map((db) => ["d1", "migrations", "apply", db, "--remote", "--env", "staging"]);
    case "development":
      return DATABASES.development.map((db) => ["d1", "migrations", "apply", `PREVIEW_${db}`, "--remote", "--config", "wrangler.preview-migrations.jsonc"]);
    default:
      return null;
  }
}
