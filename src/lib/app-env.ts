export type AppEnv = "production" | "staging" | "development";

// APP_ENV is a plain var set per environment in wrangler.jsonc.
// Anything unknown or missing is treated as non-production (fail safe).
export function getAppEnv(env: { APP_ENV?: string }): AppEnv {
  switch (env.APP_ENV) {
    case "production":
      return "production";
    case "staging":
      return "staging";
    default:
      return "development";
  }
}

export function isProduction(env: { APP_ENV?: string }): boolean {
  return getAppEnv(env) === "production";
}
