"use client";
// How this person sees dates and times (C-81), for client components. Set once by the app layout.
import { createContext, useContext } from "react";
import { DEFAULT_TIME, formatTimeFor, type TimePrefs } from "@/lib/account/preferences-shared";

const Ctx = createContext<TimePrefs>(DEFAULT_TIME);
export function TimePrefsProvider({ value, children }: { value: TimePrefs; children: React.ReactNode }) {
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
/** A formatter in the person's time zone and formats. */
export function useTimeFormat() {
  const p = useContext(Ctx);
  return (iso: string | null | undefined, withTime = true) => formatTimeFor(iso, p, withTime);
}
