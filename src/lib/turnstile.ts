// Server-side Turnstile verification. The secret lives only in the Worker
// secret TURNSTILE_SECRET_KEY (never in the repo); the site key is public.
// https://developers.cloudflare.com/turnstile/get-started/server-side-validation/

type SiteverifyResponse = {
  success: boolean;
  "error-codes"?: string[];
  hostname?: string;
  action?: string;
};

export async function verifyTurnstile(
  token: string | null | undefined,
  secret: string | undefined,
  remoteIp: string | null | undefined,
  /** Where the form is served (hosts.ts turnstileHostnames); empty = refuse every answer that names a host. */
  allowedHostnames: readonly string[],
): Promise<{ ok: boolean; errors: string[] }> {
  if (!secret) return { ok: false, errors: ["missing-secret"] };
  if (!token) return { ok: false, errors: ["missing-input-response"] };

  const body = new FormData();
  body.append("secret", secret);
  body.append("response", token);
  if (remoteIp) body.append("remoteip", remoteIp);
  body.append("idempotency_key", crypto.randomUUID());

  const res = await fetch(
    "https://challenges.cloudflare.com/turnstile/v0/siteverify",
    { method: "POST", body },
  );
  const data = (await res.json()) as SiteverifyResponse;

  const hostOk = !data.hostname || allowedHostnames.includes(data.hostname);
  return {
    ok: data.success && hostOk,
    errors: data["error-codes"] ?? (hostOk ? [] : ["hostname-mismatch"]),
  };
}
