// Test helper: an in-memory stand-in for the private R2 history store.
import type { HistoryStore } from "./batch";

export function memoryHistory(): HistoryStore & { objects: Map<string, string> } {
  const objects = new Map<string, string>();
  return { objects, put: async (key, value) => void objects.set(key, value) };
}
