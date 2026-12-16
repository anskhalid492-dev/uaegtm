// Compact storage of opening hours and social profiles on the business row (storage plan D, C-51).
// Measured before: 325 bytes (hours) and 102 bytes (socials) per business as JSON objects.
//
// Hours: a JSON array of short entries "D[-D] SPEC", consecutive days with the same SPEC merged;
//   SPEC = "24h" | "closed" | "HH:MM-HH:MM" | "?" (open, times unknown). A day with two intervals has
//   two entries. Example: ["1-5 09:00-22:00","6 10:00-14:00","6 16:00-23:00","7 closed"].
// Socials: a JSON array of [network, url, handle?], with "https://" left off the url.
// Readers accept the earlier object format too, so rows written before stay readable as they are.

import type { DayHours } from "./hours";

export type StoredHours = { weekday: number; opens: string | null; closes: string | null; is24h: boolean; closed: boolean };
export type StoredSocial = { network: string; url: string; handle: string | null };

const spec = (h: DayHours) => (h.is24h ? "24h" : h.closed ? "closed" : h.opens && h.closes ? `${h.opens}-${h.closes}` : "?");

export function encodeHours(hours: DayHours[]): string | null {
  if (!hours.length) return null;
  const days = new Map<number, string[]>();
  for (const h of [...hours].sort((a, b) => a.weekday - b.weekday)) days.set(h.weekday, [...(days.get(h.weekday) ?? []), spec(h)]);
  const out: string[] = [];
  let run: { from: number; to: number; key: string } | null = null;
  const flush = () => {
    if (!run) return;
    const d = run.from === run.to ? `${run.from}` : `${run.from}-${run.to}`;
    for (const s of run.key.split("|")) out.push(`${d} ${s}`);
  };
  for (const [day, specs] of days) {
    const key = specs.join("|");
    if (run && run.key === key && run.to === day - 1) run.to = day;
    else {
      flush();
      run = { from: day, to: day, key };
    }
  }
  flush();
  return JSON.stringify(out);
}

export function decodeHours(stored: string | null): StoredHours[] {
  if (!stored) return [];
  const items = JSON.parse(stored) as (string | { d: number; o: string | null; c: string | null; h24: number; x: number })[];
  return items.flatMap((it) => {
    if (typeof it !== "string") return [{ weekday: it.d, opens: it.o, closes: it.c, is24h: !!it.h24, closed: !!it.x }];
    const [days, s] = it.split(" ");
    const [from, to] = days.split("-").map(Number);
    const out: StoredHours[] = [];
    for (let d = from; d <= (to || from); d++) {
      const [o, c] = s.includes("-") ? s.split("-") : [null, null];
      out.push({ weekday: d, opens: o, closes: c, is24h: s === "24h", closed: s === "closed" });
    }
    return out;
  });
}

export function encodeSocials(socials: { network: string; url: string; handle: string | null }[]): string | null {
  if (!socials.length) return null;
  return JSON.stringify(socials.map((s) => [s.network, s.url.replace(/^https:\/\//, ""), ...(s.handle ? [s.handle] : [])]));
}

export function decodeSocials(stored: string | null): StoredSocial[] {
  if (!stored) return [];
  const items = JSON.parse(stored) as (string[] | { n: string; u: string; h: string | null })[];
  return items.map((it) => (Array.isArray(it) ? { network: it[0], url: /^[a-z][a-z0-9+.-]*:\/\//i.test(it[1]) ? it[1] : `https://${it[1]}`, handle: it[2] ?? null } : { network: it.n, url: it.u, handle: it.h }));
}
