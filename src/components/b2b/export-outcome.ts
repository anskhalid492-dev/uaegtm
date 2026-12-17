// Plain module (no "use client") so server pages and client tables share the same words.
import type { StatusTone } from "@/components/ui";

/** Words and tone for an export's last download outcome (shared with the dashboard). */
export const OUTCOME: Record<string, { label: string; tone: StatusTone }> = {
  completed: { label: "Downloaded", tone: "ok" },
  interrupted: { label: "Interrupted", tone: "warn" },
  failed: { label: "Failed", tone: "error" },
  streaming: { label: "Downloading", tone: "neutral" },
};
