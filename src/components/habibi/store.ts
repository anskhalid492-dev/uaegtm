"use client";

// Habibi's conversation for this browser tab only (C-70): kept in memory and in sessionStorage, so it
// survives moving between pages but ends with the tab. Never sent anywhere to be stored. Browser
// storage can be unavailable or throw, so every access is guarded.
import { useSyncExternalStore } from "react";
import type { Card } from "@/lib/habibi/tools";

export type Product = "people" | "companies" | "local";
export type Message = { id: string; role: "user" | "habibi"; text: string; ignored?: string[]; tone?: "error" | "note"; cards?: Card[] };
export type Conversation = { product: Product | null; messages: Message[] };

const EMPTY: Conversation = { product: null, messages: [] };
const KEY = (ws: string) => `uaegtm.habibi.${ws}`;
const MAX = 40;
const cache = new Map<string, Conversation>();
const listeners = new Set<() => void>();

function load(ws: string): Conversation {
  const hit = cache.get(ws);
  if (hit) return hit;
  let c = EMPTY;
  try {
    const raw = sessionStorage.getItem(KEY(ws));
    const v = raw ? (JSON.parse(raw) as Conversation) : null;
    if (v && Array.isArray(v.messages)) c = { product: ["people", "companies", "local"].includes(v.product as string) ? v.product : null, messages: v.messages.slice(-MAX) };
  } catch {
    c = EMPTY;
  }
  cache.set(ws, c);
  return c;
}

export function saveConversation(ws: string, c: Conversation) {
  const next = { product: c.product, messages: c.messages.slice(-MAX) };
  cache.set(ws, next);
  try {
    sessionStorage.setItem(KEY(ws), JSON.stringify(next));
  } catch {
    // Storage full or blocked: the conversation still works for this page.
  }
  for (const l of listeners) l();
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export function useConversation(ws: string): Conversation {
  return useSyncExternalStore(
    subscribe,
    () => load(ws),
    () => EMPTY,
  );
}
