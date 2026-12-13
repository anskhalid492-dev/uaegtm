// Launch-control gate backed by the core database. Controls are read once per request.
import type { AuthGate } from "@/lib/auth/options";
import type { Db } from "@/lib/db/types";
import { hasAnyAccess } from "@/lib/workspaces/access";
import { getLaunchControls, type LaunchControls } from "./controls";

export function dbGate(core: Db, env: { APP_ENV?: string }): AuthGate {
  let cached: Promise<LaunchControls> | null = null;
  return {
    controls: () => (cached ??= getLaunchControls(core, env)),
    // Access list, or a pending/accepted workspace or platform invitation (C-41).
    hasAccess: (email) => hasAnyAccess(core, email),
    emailOfUser: async (userId) => (await core.prepare(`SELECT email FROM "user" WHERE id = ?`).bind(userId).first<{ email: string }>())?.email ?? null,
  };
}
