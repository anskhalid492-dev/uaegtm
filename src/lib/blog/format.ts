// Browser-safe Blog helpers (C-141): image addresses and dates, shared by public pages and the admin editor.
import type { Media } from "./service";

export const dateText = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Dubai" });
/** Public address of an uploaded image; the version changes when the image is replaced (cache key). */
export const mediaSrc = (m: Pick<Media, "id" | "version">, base = "/blog/media") => `${base}/${m.id}?v=${m.version}`;
/** "2026-12-31T09:30" typed as UAE time (UTC+4, no daylight saving) → ISO timestamp. */
export function uaeLocalToIso(v: string): string | null {
  const m = v.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/);
  if (!m) return null;
  const t = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]) - 4 * 3600_000;
  return Number.isFinite(t) ? new Date(t).toISOString() : null;
}
export const isoToUaeLocal = (iso: string) => new Date(Date.parse(iso) + 4 * 3600_000).toISOString().slice(0, 16);
