// Loads a Local Business profile for the customer page, with the same protection and privacy check as
// search (the profile never includes contact values: only whether they are on file).
import { D1LocalSearch } from "@/lib/search/d1-local";
import { categoryWordsFor, privacyGuard, protectionFor, searchEnv } from "@/lib/search/env";
import { protect, RateLimited } from "@/lib/search/protect";
import type { LocalProfile } from "@/lib/search/types";
import type { Loaded } from "./profile-load";

export async function loadBusiness(id: string, who: { userId: string; workspaceId: string }): Promise<Loaded<LocalProfile>> {
  const env = await searchEnv();
  try {
    const guard = await privacyGuard(env);
    const service = new D1LocalSearch(env.LOCAL_DB, guard.begin?.() ?? guard, categoryWordsFor(env.DB));
    const value = await protect({ kind: "profile", key: `business:${id}`, ...who }, () => service.profile(id), protectionFor(env, env.LOCAL_DB));
    return value ? { state: "ok", value } : { state: "not_found" };
  } catch (e) {
    return e instanceof RateLimited ? { state: "rate_limited" } : { state: "unavailable" };
  }
}
