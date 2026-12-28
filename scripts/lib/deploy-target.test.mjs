import { describe, expect, it } from "vitest";
import { DATABASES, migrationCommands, resolveDeployTarget } from "./deploy-target.mjs";

describe("resolveDeployTarget", () => {
  it("never migrates outside Workers Builds", () => {
    const r = resolveDeployTarget({ isWorkersCI: false, branch: "main", deployTarget: "production" });
    expect(r).toEqual({ target: "local", wranglerEnv: null, migrate: "none" });
    expect(migrationCommands(r)).toBeNull();
  });

  it("main on the production Worker migrates production", () => {
    const r = resolveDeployTarget({ isWorkersCI: true, branch: "main", deployTarget: "production" });
    expect(r.migrate).toBe("production");
    expect(migrationCommands(r)).toEqual([
      ["d1", "migrations", "apply", "DB", "--remote"],
      ["d1", "migrations", "apply", "B2B_DB", "--remote"],
      ["d1", "migrations", "apply", "LOCAL_DB", "--remote"],
      ["d1", "migrations", "apply", "IDENTITY_DB", "--remote"],
    ]);
  });

  it("main without DEPLOY_TARGET is treated as production (current setup)", () => {
    const r = resolveDeployTarget({ isWorkersCI: true, branch: "main", deployTarget: null });
    expect(r.target).toBe("production");
  });

  it("refuses a non-main branch on the production Worker", () => {
    expect(() =>
      resolveDeployTarget({ isWorkersCI: true, branch: "feature-x", deployTarget: "production" }),
    ).toThrow(/production Worker/);
  });

  it("refuses a non-main branch with no DEPLOY_TARGET", () => {
    expect(() => resolveDeployTarget({ isWorkersCI: true, branch: "feature-x", deployTarget: "" })).toThrow(
      /DEPLOY_TARGET/,
    );
  });

  it("staging branch on the staging Worker migrates staging only", () => {
    const r = resolveDeployTarget({ isWorkersCI: true, branch: "staging", deployTarget: "staging" });
    expect(r).toEqual({ target: "staging", wranglerEnv: "staging", migrate: "staging" });
    for (const cmd of migrationCommands(r)) {
      expect(cmd).toContain("--env");
      expect(cmd).toContain("staging");
    }
    expect(migrationCommands(r).map((c) => c[3])).toEqual(["DB", "B2B_DB", "LOCAL_DB", "IDENTITY_DB"]);
  });

  it("feature branches on the staging Worker are development previews", () => {
    const r = resolveDeployTarget({ isWorkersCI: true, branch: "feature-x", deployTarget: "staging" });
    expect(r.target).toBe("development");
    expect(migrationCommands(r).map((c) => c[3])).toEqual(["PREVIEW_DB", "PREVIEW_B2B_DB", "PREVIEW_LOCAL_DB", "PREVIEW_IDENTITY_DB"]);
    for (const cmd of migrationCommands(r)) expect(cmd).toContain("wrangler.preview-migrations.jsonc");
  });

  it("main built by the staging Worker is a development preview, never production", () => {
    const r = resolveDeployTarget({ isWorkersCI: true, branch: "main", deployTarget: "staging" });
    expect(r.migrate).toBe("development");
  });

  it("rejects unknown targets", () => {
    expect(() => resolveDeployTarget({ isWorkersCI: true, branch: "main", deployTarget: "prod" })).toThrow(
      /Unknown DEPLOY_TARGET/,
    );
  });

  it("no non-production resolution ever produces the production migration command", () => {
    const prod = JSON.stringify(["d1", "migrations", "apply", "DB", "--remote"]);
    for (const branch of ["staging", "feature-a", "main", "dependabot/x"]) {
      const r = resolveDeployTarget({ isWorkersCI: true, branch, deployTarget: "staging" });
      expect(JSON.stringify(migrationCommands(r))).not.toBe(prod);
    }
  });
});

describe("migrated databases match wrangler config", () => {
  it("each environment migrates exactly its own databases that have migrations", async () => {
    const { experimental_readRawConfig } = await import("wrangler");
    const { rawConfig } = experimental_readRawConfig({ config: "wrangler.jsonc" });
    const preview = experimental_readRawConfig({ config: "wrangler.preview-migrations.jsonc" }).rawConfig;
    const migrated = (dbs) => (dbs ?? []).filter((d) => d.migrations_dir).map((d) => d.binding);
    expect(migrated(rawConfig.d1_databases)).toEqual(DATABASES.production);
    expect(migrated(rawConfig.env.staging.d1_databases)).toEqual(DATABASES.staging);
    expect(migrated(rawConfig.env.staging.previews.d1_databases)).toEqual(DATABASES.development);
    expect(migrated(preview.d1_databases)).toEqual(DATABASES.development.map((d) => `PREVIEW_${d}`));
  });
});
