// The Google OAuth client for this environment, from Worker secrets (GOOGLE_SHEETS_CLIENT_ID /
// GOOGLE_SHEETS_CLIENT_SECRET; separate Google OAuth clients for staging and production). Local
// end-to-end tests talk to an in-memory fake Google instead (never a deployed environment).

import { e2eLocal } from "@/lib/auth/config";
import { appOrigin } from "@/lib/mcp/oauth";
import { fakeGoogleFetch } from "./fake";
import { CALLBACK_PATH, type GoogleFetch, type OAuthClient } from "./oauth";
import type { SheetsEnv } from "./settings";

export type GoogleEnv = SheetsEnv & { PUBLIC_APP_URL?: string; E2E_MODE?: string };

export const isFake = (env: GoogleEnv) => e2eLocal(env, appOrigin(env));
export const googleFetch = (env: GoogleEnv): GoogleFetch => (isFake(env) ? fakeGoogleFetch() : (url, init) => fetch(url, init));

export function oauthClient(env: GoogleEnv): OAuthClient | null {
  if (!env.GOOGLE_SHEETS_CLIENT_ID || !env.GOOGLE_SHEETS_CLIENT_SECRET) return null;
  return { clientId: env.GOOGLE_SHEETS_CLIENT_ID, clientSecret: env.GOOGLE_SHEETS_CLIENT_SECRET, redirectUri: `${appOrigin(env)}${CALLBACK_PATH}`, fetch: googleFetch(env), ...(isFake(env) ? { authUrl: `${appOrigin(env)}/api/integrations/google-sheets/fake-consent` } : {}) };
}
