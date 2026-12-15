import { beforeEach, expect, it } from "vitest";
import { resetPressure, signalPressure, underPressure, yieldToSearch, type PressureKv } from "./pressure";

function kv(): PressureKv & { puts: number } {
  const m = new Map<string, string>();
  const o = { puts: 0, get: async (k: string) => m.get(k) ?? null, put: async (k: string, v: string) => void (o.puts++, m.set(k, v)) };
  return o;
}
beforeEach(() => resetPressure());

it("signals pressure at most once a minute and background loops wait (bounded) while it is set", async () => {
  const store = kv();
  await signalPressure(store, 1_000_000);
  await signalPressure(store, 1_010_000);
  expect(store.puts).toBe(1);
  expect(await underPressure(store)).toBe(true);
  expect(await underPressure(undefined)).toBe(false);
  const sleeps: string[] = [];
  const step = { do: <T,>(_n: string, fn: () => Promise<T>) => fn(), sleep: async (n: string) => void sleeps.push(n) };
  expect(await yieldToSearch(step, store, "x", 3)).toBe(3); // never forever
  expect(sleeps).toHaveLength(3);
  expect(await yieldToSearch(step, kv(), "y")).toBe(0);
});
