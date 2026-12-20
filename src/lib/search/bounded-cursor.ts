// Cursor of a bounded sort (C-71): ["b", sort id, unknown flag, value, sort_key, doc], URL-safe base64.
// Shared by the B2B and local search services.
import { InvalidQuery } from "./types";

export type BoundedCursor = [number, string | number, string, number];

export const encodeBounded = (id: string, c: BoundedCursor) =>
  btoa(unescape(encodeURIComponent(JSON.stringify(["b", id, ...c]))))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");

export function decodeBounded(id: string, c: string | undefined): BoundedCursor | null {
  if (!c) return null;
  try {
    const v = JSON.parse(decodeURIComponent(escape(atob(c.replace(/-/g, "+").replace(/_/g, "/")))));
    if (Array.isArray(v) && v.length === 6 && v[0] === "b" && v[1] === id && (v[2] === 0 || v[2] === 1) && (typeof v[3] === "string" || typeof v[3] === "number") && typeof v[4] === "string" && Number.isInteger(v[5])) return [v[2], v[3], v[4], v[5]];
  } catch {
    /* fall through */
  }
  throw new InvalidQuery("Invalid cursor");
}
