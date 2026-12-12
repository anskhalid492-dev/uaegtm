import { describe, expect, it } from "vitest";
import { migrationArgs, resolveDeployTarget } from "./deploy-target.mjs";

describe("resolveDeployTarget", () => {
  it("never migrates outside Workers Builds", () => {
    const r = resolveDeployTarget({ isWorkersCI: false, branch: "main", deployTarget: "production" });
    expect(r).toEqual({ target: "local", wranglerEnv: null, migrate: "none" });
    expect(migrationArgs(r)).toBeNull();
  });

  it("main on the production Worker migrates production", () => {
    const r = resolveDeployTarget({ isWorkersCI: true, branch: "main", deployTarget: "production" });
    expect(r.migrate).toBe("production");
    expect(migrationArgs(r)).toEqual(["d1", "migrations", "apply", "DB", "--remote"]);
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
    expect(migrationArgs(r)).toContain("--env");
    expect(migrationArgs(r)).not.toEqual(["d1", "migrations", "apply", "DB", "--remote"]);
  });

  it("feature branches on the staging Worker are development previews", () => {
    const r = resolveDeployTarget({ isWorkersCI: true, branch: "feature-x", deployTarget: "staging" });
    expect(r.target).toBe("development");
    expect(migrationArgs(r)).toContain("PREVIEW_DB");
    expect(migrationArgs(r)).toContain("wrangler.preview-migrations.jsonc");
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
      expect(JSON.stringify(migrationArgs(r))).not.toBe(prod);
    }
  });
});
