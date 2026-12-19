"use client";
// A time in the person's own date format and time zone (Settings → Preferences).
import { useTimeFormat } from "@/components/app/time-prefs";

export function RelativeTime({ iso }: { iso: string }) {
  const fmt = useTimeFormat();
  return <time dateTime={iso}>{fmt(iso)}</time>;
}
