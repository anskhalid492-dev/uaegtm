"use client";

import { CheckCircle2, Info, X } from "lucide-react";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { cx } from "./cx";
import { Icon } from "./icon";

/**
 * Short confirmations after an action ("Saved 24 companies to Dubai logistics").
 * Announced politely, dismissed by itself after 6 s (paused while hovered or focused), or with ×.
 * Never use a toast for an error the person must act on: use Notice or ErrorState on the page.
 */
export type ToastTone = "success" | "info";
type ToastItem = { id: number; title: string; body?: string; tone: ToastTone };
type ToastApi = { toast: (t: { title: string; body?: string; tone?: ToastTone }) => void };

const ToastContext = createContext<ToastApi | null>(null);
const LIFETIME_MS = 6000;
const MAX_VISIBLE = 3;

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const next = useRef(1);
  const dismiss = useCallback((id: number) => setItems((xs) => xs.filter((x) => x.id !== id)), []);
  const api = useMemo<ToastApi>(
    () => ({
      toast: ({ title, body, tone = "success" }) => setItems((xs) => [...xs, { id: next.current++, title, body, tone }].slice(-MAX_VISIBLE)),
    }),
    [],
  );
  return (
    <ToastContext.Provider value={api}>
      {children}
      {/* The live region exists before any toast, so screen readers announce new ones. */}
      <div aria-live="polite" aria-relevant="additions" className="pointer-events-none fixed inset-x-0 bottom-0 z-60 flex flex-col items-center gap-2 p-4 sm:items-end">
        {items.map((t) => (
          <ToastView key={t.id} item={t} onDismiss={() => dismiss(t.id)} />
        ))}
      </div>
    </ToastContext.Provider>
  );
}

function ToastView({ item, onDismiss }: { item: ToastItem; onDismiss: () => void }) {
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    if (paused) return;
    const t = setTimeout(onDismiss, LIFETIME_MS);
    return () => clearTimeout(t);
  }, [paused, onDismiss]);
  return (
    <div
      role="status"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      className="pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded bg-ink px-4 py-3 text-sm text-white shadow-overlay"
    >
      <Icon icon={item.tone === "success" ? CheckCircle2 : Info} className={cx("mt-0.5", item.tone === "success" ? "text-[#7fd0a0]" : "text-white")} />
      <div className="min-w-0 flex-1">
        <p className="font-medium">{item.title}</p>
        {item.body && <p className="mt-0.5 text-white/80">{item.body}</p>}
      </div>
      <button type="button" onClick={onDismiss} aria-label="Dismiss notification" className="-m-1 rounded p-1 text-white/80 hover:text-white">
        <Icon icon={X} />
      </button>
    </div>
  );
}

/** `const { toast } = useToast(); toast({ title: "Saved" })`. Needs ToastProvider (root layout). */
export function useToast(): ToastApi {
  const api = useContext(ToastContext);
  if (!api) throw new Error("useToast needs <ToastProvider> (mounted in the root layout).");
  return api;
}
