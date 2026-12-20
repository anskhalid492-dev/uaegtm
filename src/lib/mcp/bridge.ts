// Hand-off from the OAuth layer (worker.ts) to the MCP route inside the app (C-90).
// worker.ts validates the bearer token with the OAuth library, stores the verified identity here under
// a fresh random handle, and forwards the request to INTERNAL_PATH with only that handle in a header.
// The route takes the identity back (once). worker.ts deletes INTERNAL_HEADER from every incoming
// request, so nothing outside can supply a handle, and a handle never leaves this isolate.

import type { McpProps } from "./oauth";

export const INTERNAL_PATH = "/api/mcp-internal";
export const INTERNAL_HEADER = "x-uaegtm-mcp-handoff";
export type Principal = McpProps & { scopes: string[]; clientId: string };

const KEY = Symbol.for("uaegtm.mcp.handoff");
type Entry = { p: Principal; at: number };
const store = (): Map<string, Entry> => {
  const g = globalThis as unknown as Record<symbol, Map<string, Entry> | undefined>;
  return (g[KEY] ??= new Map());
};

export function handOff(p: Principal): string {
  const m = store();
  const now = Date.now();
  for (const [k, v] of m) if (now - v.at > 30_000) m.delete(k); // never left behind
  const handle = crypto.randomUUID();
  m.set(handle, { p, at: now });
  return handle;
}

/** The verified identity for this request, or null. Single use. */
export function takeHandOff(handle: string | null): Principal | null {
  if (!handle) return null;
  const m = store();
  const e = m.get(handle);
  m.delete(handle);
  return e && Date.now() - e.at <= 30_000 ? e.p : null;
}
