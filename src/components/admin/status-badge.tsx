export type StatusTone = "ok" | "warn" | "error" | "neutral" | "planned";

const tones: Record<StatusTone, { dot: string; text: string; bg: string }> = {
  ok: { dot: "bg-brand-green", text: "text-brand-green-hover", bg: "bg-brand-green-tint" },
  warn: { dot: "bg-warn", text: "text-warn", bg: "bg-warn-tint" },
  error: { dot: "bg-danger", text: "text-danger", bg: "bg-danger-tint" },
  neutral: { dot: "bg-subtle", text: "text-muted", bg: "bg-surface" },
  planned: { dot: "border border-subtle bg-transparent", text: "text-muted", bg: "bg-transparent" },
};

/** Status is always shown as text + dot, never colour alone. */
export function StatusBadge({ tone, children }: { tone: StatusTone; children: React.ReactNode }) {
  const t = tones[tone];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded px-1.5 py-0.5 text-xs font-medium ${t.bg} ${t.text}`}>
      <span aria-hidden className={`h-1.5 w-1.5 shrink-0 rounded-full ${t.dot}`} />
      {children}
    </span>
  );
}
