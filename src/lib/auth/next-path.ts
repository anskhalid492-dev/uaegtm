/**
 * Where to send someone after sign-in. Only our own customer pages, as a path (never another
 * site, never a protocol-relative URL), so the `next` parameter can't be used for redirects.
 */
export function safeNext(raw: unknown): string {
  const v = Array.isArray(raw) ? raw.at(-1) : raw;
  if (typeof v !== "string" || v.length > 200) return "/app";
  if (!/^\/(app(\/[A-Za-z0-9/_-]*)?|onboarding|invite\/[A-Za-z0-9_-]{20,100}|oauth\/continue\/[a-f0-9]{32})$/.test(v)) return "/app";
  return v;
}
