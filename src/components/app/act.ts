"use client";
// Calls the customer workspace actions API (src/app/api/app/actions). Same-origin JSON POST.
/** `code` is the server's machine code when it gives one (e.g. "quote_changed", "spending_blocked"). */
export type ActResult = { ok: true; [k: string]: unknown } | { ok: false; error: string; status: number; code?: string; quote?: unknown };

export async function act(body: Record<string, unknown>): Promise<ActResult> {
  try {
    const res = await fetch("/api/app/actions", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    if (res.ok) return { ...(data as object), ok: true };
    // Session ended: a full page load to sign-in clears any client state.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    if (res.status === 401) window.location.assign(`/sign-in?next=${encodeURIComponent(window.location.pathname)}`);
    return {
      ok: false,
      status: res.status,
      error: typeof data.error === "string" ? data.error : "Something went wrong. Try again.",
      ...(typeof data.code === "string" ? { code: data.code } : {}),
      ...(data.quote ? { quote: data.quote } : {}),
    };
  } catch {
    return { ok: false, status: 0, error: "Couldn't reach UAEGTM. Check your connection and try again." };
  }
}
