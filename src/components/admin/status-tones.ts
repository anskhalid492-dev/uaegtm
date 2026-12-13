import type { StatusTone } from "@/components/ui";

// Shared by server pages and client tables (a value exported from a "use client" file
// isn't usable in a server component, so it lives here).
export const STATUS_TONE: Record<string, StatusTone> = { active: "ok", suspended: "warn", deleted: "neutral", pending: "warn", accepted: "ok", revoked: "neutral", expired: "neutral" };
