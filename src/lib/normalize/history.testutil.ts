// Test helper: an in-memory stand-in for the private R2 history store.
import type { HistoryStore } from "./batch";

export function memoryHistory(): HistoryStore & { objects: Map<string, string | Uint8Array> } {
  const objects = new Map<string, string | Uint8Array>();
  return {
    objects,
    put: async (key, value) => void objects.set(key, value),
    get: async (key) => {
      const v = objects.get(key);
      if (v === undefined) return null;
      const bytes = typeof v === "string" ? new TextEncoder().encode(v) : v;
      return { arrayBuffer: async () => bytes.slice().buffer };
    },
  };
}
