// Starts a local copy of the production Worker for the end-to-end tests:
// fresh local databases (all migrations), throwaway admin secrets in .dev.vars,
// and a signed admin session for the tests (e2e/.auth.json). Nothing here is real.
// Requires `npm run build:cf` first.

import { spawn, spawnSync } from "node:child_process";
import { createHash, createHmac, pbkdf2Sync, randomBytes } from "node:crypto";
import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { experimental_readRawConfig } from "wrangler";

const PORT = 8799;
const STATE = ".wrangler/e2e-state";
const EMAIL = "support@munchreach.com"; // ADMIN_EMAILS of the production config

const MARKER = "# e2e only";
if (existsSync(".dev.vars") && readFileSync(".dev.vars", "utf8").startsWith(MARKER)) rmSync(".dev.vars"); // left by an interrupted run
if (existsSync(".dev.vars")) {
  console.error("e2e: .dev.vars already exists; remove it first so real values are never overwritten.");
  process.exit(1);
}

const b64url = (b) => Buffer.from(b).toString("base64url");
const B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
const base32 = (bytes) => {
  let bits = 0, value = 0, out = "";
  for (const b of bytes) {
    value = (value << 8) | b;
    bits += 8;
    while (bits >= 5) {
      out += B32[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  return bits ? out + B32[(value << (5 - bits)) & 31] : out;
};

// Same formats as src/lib/admin/auth/{password,session,totp}.ts.
const salt = randomBytes(16);
const passwordHash = `pbkdf2-sha256$100000$${b64url(salt)}$${b64url(pbkdf2Sync(randomBytes(24).toString("hex"), salt, 100000, 32, "sha256"))}`;
const totpSecret = base32(randomBytes(20));
const sessionSecret = b64url(randomBytes(32));
const cv = b64url(createHash("sha256").update(`${passwordHash}|${totpSecret}`).digest().subarray(0, 12));
const now = Math.floor(Date.now() / 1000);
const body = b64url(JSON.stringify({ sub: EMAIL, iat: now, exp: now + 6 * 3600, cv }));
const token = `${body}.${b64url(createHmac("sha256", sessionSecret).update(body).digest())}`;

// The production config plus what Phase 3.1 needs and production doesn't have yet (staging and previews
// only): a local identity database and the Normalise workflow. Generated, never committed.
const CONFIG = ".wrangler-e2e.json";
const { rawConfig } = experimental_readRawConfig({ config: "wrangler.jsonc" });
const top = { ...rawConfig };
delete top.env; // the production (top-level) Worker only
writeFileSync(
  CONFIG,
  JSON.stringify({
    ...top,
    // Production binds the identity database and Normalise itself since C-151; local copies stay local.
    d1_databases: top.d1_databases.map((d) => (d.binding === "IDENTITY_DB" ? { ...d, database_name: "e2e-identity", database_id: "00000000-0000-4000-8000-0000000000e2" } : d)),
    workflows: top.workflows.map((w) => (w.binding === "NORMALIZE_WORKFLOW" ? { ...w, name: "uaegtm-e2e-normalize" } : w)),
  }),
);

rmSync(STATE, { recursive: true, force: true });
for (const db of ["DB", "B2B_DB", "LOCAL_DB", "IDENTITY_DB"]) {
  const r = spawnSync("npx", ["wrangler", "d1", "migrations", "apply", db, "--local", "--persist-to", STATE, "-c", CONFIG], { stdio: "ignore" });
  if (r.status !== 0) {
    console.error(`e2e: migrating ${db} failed`);
    process.exit(1);
  }
}
writeFileSync(".dev.vars", `${MARKER}, deleted by e2e/teardown.ts\nADMIN_PASSWORD_HASH="${passwordHash}"\nADMIN_TOTP_SECRET="${totpSecret}"\nADMIN_SESSION_SECRET="${sessionSecret}"\nBETTER_AUTH_SECRET="${b64url(randomBytes(32))}"\nTURNSTILE_SECRET_KEY="1x0000000000000000000000000000000AA"\nPRIVACY_HASH_KEY_1="${randomBytes(32).toString("base64")}"\nPRIVACY_DEDUP_KEY_1="${randomBytes(32).toString("base64")}"\nPRIVACY_ENC_KEY_1="${randomBytes(32).toString("base64")}"\nAI_CONFIG_KEY_1="${randomBytes(32).toString("base64")}"\nGOOGLE_SHEETS_CLIENT_ID="e2e-fake-client"\nGOOGLE_SHEETS_CLIENT_SECRET="e2e-fake-secret"\n`);
writeFileSync("e2e/.auth.json", JSON.stringify({ email: EMAIL, token }));

// Customer auth runs in its guarded local test mode (src/lib/auth/config.ts e2eLocal): no Turnstile,
// sign-in links go to a KV outbox the tests read. It needs a non-production APP_ENV and a localhost URL.
// E2E_DOMAINS=1 runs the separate addresses of production (C-96) on *.localhost; otherwise one address.
const local = `http://localhost:${PORT}`;
const [site, app, admin] = process.env.E2E_DOMAINS ? [local, `http://app.localhost:${PORT}`, `http://admin.localhost:${PORT}`] : [local, local, local];
const vars = ["APP_ENV:development", "E2E_MODE:local", `PUBLIC_SITE_URL:${site}`, `PUBLIC_APP_URL:${app}`, `PUBLIC_ADMIN_URL:${admin}`].flatMap((v) => ["--var", v]);
const child = spawn("npx", ["wrangler", "dev", "--local", "--port", String(PORT), "--persist-to", STATE, "-c", CONFIG, ...vars], { stdio: "inherit" });
const cleanup = () => {
  rmSync(".dev.vars", { force: true });
  rmSync("e2e/.auth.json", { force: true });
  rmSync(CONFIG, { force: true });
};
for (const sig of ["SIGINT", "SIGTERM"]) process.on(sig, () => (child.kill(sig), cleanup(), process.exit(0)));
child.on("exit", (code) => (cleanup(), process.exit(code ?? 0)));
