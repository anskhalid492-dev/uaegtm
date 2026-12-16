// Loads a profile for a customer page: the same protection as search (per-user and per-workspace rate
// limits, breaker, retries) and the privacy check (fails closed). Returns a state the page can show.
import type { Db } from "@/lib/db/types";
import { privacyGuard, protectionFor, searchEnv } from "@/lib/search/env";
import { protect, RateLimited } from "@/lib/search/protect";
import { companyProfile, personProfile, type CompanyProfile, type PersonProfile } from "./profiles";

export type Loaded<T> = { state: "ok"; value: T } | { state: "not_found" } | { state: "rate_limited" } | { state: "unavailable" };

export async function loadProfile(kind: "person", id: string, who: { userId: string; workspaceId: string }): Promise<Loaded<PersonProfile>>;
export async function loadProfile(kind: "company", id: string, who: { userId: string; workspaceId: string }): Promise<Loaded<CompanyProfile>>;
export async function loadProfile(kind: "person" | "company", id: string, who: { userId: string; workspaceId: string }): Promise<Loaded<PersonProfile | CompanyProfile>> {
  const env = await searchEnv();
  try {
    const guard = await privacyGuard(env);
    const identity = (env as unknown as { IDENTITY_DB?: Db }).IDENTITY_DB ?? null;
    const deps = { b2b: env.B2B_DB, identity, guard: guard.begin?.() ?? guard };
    const run = (): Promise<PersonProfile | CompanyProfile | null> => (kind === "person" ? personProfile(deps, id) : companyProfile(deps, id));
    const value = await protect({ kind: "profile", key: `${kind}:${id}`, ...who }, run, protectionFor(env, env.B2B_DB, "search_b2b_state"));
    return value ? { state: "ok", value } : { state: "not_found" };
  } catch (e) {
    return e instanceof RateLimited ? { state: "rate_limited" } : { state: "unavailable" };
  }
}
