// Server-side Turnstile verification. The secret lives only in the Worker
// secret TURNSTILE_SECRET_KEY (never in the repo); the site key is public.
// https://developers.cloudflare.com/turnstile/get-started/server-side-validation/

type SiteverifyResponse = {
  success: boolean;
  "error-codes"?: string[];
  hostname?: string;
  action?: string;
};

const ALLOWED_HOSTNAMES = new Set(["uaegtm.com", "www.uaegtm.com"]);

export async function verifyTurnstile(
  token: string | null | undefined,
  secret: string | undefined,
  remoteIp?: string | null,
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

  const hostOk = !data.hostname || ALLOWED_HOSTNAMES.has(data.hostname);
  return {
    ok: data.success && hostOk,
    errors: data["error-codes"] ?? (hostOk ? [] : ["hostname-mismatch"]),
  };
}
