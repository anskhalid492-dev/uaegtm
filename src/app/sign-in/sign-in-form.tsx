"use client";

import Script from "next/script";
import { useRef, useState } from "react";
import { Button, Field, Input, Notice } from "@/components/ui";
import { MAGIC_LINK_TTL_SECONDS, TURNSTILE_ACTION } from "@/lib/auth/options";

declare global {
  interface Window {
    turnstile?: { reset: (widget?: string) => void };
  }
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function post(path: string, body: unknown, captcha: string) {
  const res = await fetch(`/api/auth${path}`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-captcha-response": captcha },
    body: JSON.stringify(body),
  });
  const data = (await res.json().catch(() => ({}))) as { url?: string; message?: string };
  return { ok: res.ok, status: res.status, data };
}

function friendly(status: number, message?: string) {
  if (status === 429) return "Too many attempts. Wait a few minutes, then try again.";
  if (status === 403 || /captcha/i.test(message ?? "")) return "We couldn't confirm you're human. Wait for the check below to finish, then try again.";
  return message && !/internal/i.test(message) ? message : "Something went wrong. Try again in a moment.";
}

export function SignInForm({
  siteKey,
  magicLinkEnabled,
  googleEnabled,
  gated,
  initialError,
  next = "/app",
  mode = "log-in",
  cta,
  terms,
}: {
  siteKey: string;
  magicLinkEnabled: boolean;
  googleEnabled: boolean;
  /** Some addresses can't get in (private beta / invitation-only): don't promise an email. */
  gated: boolean;
  initialError: string | null;
  /** Already checked by safeNext on the server. */
  next?: string;
  /** Same secure email link either way (the first link creates the account); only the words differ. */
  mode?: "log-in" | "sign-up";
  /** Button label from the content inventory. */
  cta?: string;
  /** Sign up: the Terms and Privacy Policy to accept, and the version a new account's link carries back to setup. */
  terms?: { version: string; termsUrl: string; privacyUrl: string };
}) {
  const back = mode === "sign-up" ? "/sign-up" : "/sign-in";
  const form = useRef<HTMLFormElement>(null);
  const [email, setEmail] = useState("");
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(initialError);
  const [busy, setBusy] = useState<"email" | "google" | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [accepted, setAccepted] = useState(false);
  const [termsError, setTermsError] = useState<string | null>(null);
  // New accounts land in first-time setup; from sign-up they bring the accepted version, recorded there on the server.
  // New accounts made on the sign-up form carry the accepted Terms version into setup, which records it.
  // Only for the plain flow: a sign-in that returns somewhere specific (an invitation) keeps its destination,
  // and setup then asks for the acceptance itself.
  const newUser = terms && next === "/app" ? `/onboarding?terms=${encodeURIComponent(terms.version)}` : undefined;
  const termsOk = () => {
    if (!terms || accepted) return true;
    setTermsError("Accept the Terms of Service and Privacy Policy to create your account.");
    return false;
  };

  const captcha = () => new FormData(form.current!).get("cf-turnstile-response")?.toString() ?? "";

  async function sendLink(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const emailOk = EMAIL.test(email.trim());
    setFieldError(emailOk ? null : "Enter your work email, like name@company.ae.");
    if (!termsOk() || !emailOk) return;
    setBusy("email");
    const r = await post("/sign-in/magic-link", { email: email.trim(), callbackURL: next, ...(newUser ? { newUserCallbackURL: newUser } : {}), errorCallbackURL: back }, captcha());
    window.turnstile?.reset(); // a token works once
    setBusy(null);
    if (r.ok) setSentTo(email.trim());
    else setError(friendly(r.status, r.data.message));
  }

  async function google() {
    setError(null);
    if (!termsOk()) return;
    setBusy("google");
    const r = await post("/sign-in/social", { provider: "google", callbackURL: next, ...(newUser ? { newUserCallbackURL: newUser } : {}), errorCallbackURL: back }, captcha());
    window.turnstile?.reset();
    if (r.ok && r.data.url) {
      window.location.assign(r.data.url);
      return;
    }
    setBusy(null);
    setError(friendly(r.status, r.data.message));
  }

  const termsBox = terms ? (
        <div>
          <label className="flex cursor-pointer items-start gap-2.5 text-[13.5px] leading-5 text-black">
            <input
              type="checkbox"
              checked={accepted}
              onChange={(e) => (setAccepted(e.target.checked), setTermsError(null))}
              aria-invalid={termsError ? true : undefined}
              aria-describedby={termsError ? "terms-error" : undefined}
              className="mt-0.5 size-4 shrink-0 cursor-pointer rounded-[3px] accent-olive"
            />
            <span>
              I agree to the{" "}
              <a href={terms.termsUrl} target="_blank" rel="noopener" className="font-medium text-olive underline decoration-olive/40 underline-offset-2 hover:decoration-olive">Terms of Service</a>{" "}
              and{" "}
              <a href={terms.privacyUrl} target="_blank" rel="noopener" className="font-medium text-olive underline decoration-olive/40 underline-offset-2 hover:decoration-olive">Privacy Policy</a>.
            </span>
          </label>
          {termsError && <p id="terms-error" className="mt-1.5 pl-[26px] text-[13px] font-medium text-danger">{termsError}</p>}
        </div>
        ) : null;

  if (sentTo) {
    return (
      <div className="space-y-4" role="status">
        <Notice tone="success" title="Check your email">
          {gated ? "If this address has access, we've sent a link to " : mode === "sign-up" ? "We sent your sign-up link to " : "We sent a sign-in link to "}
          <strong className="font-medium">{sentTo}</strong>. It works once and expires in {MAGIC_LINK_TTL_SECONDS / 60} minutes.
        </Notice>
        <p className="text-sm text-muted">Nothing arrived after a few minutes? Check your spam folder, or send a new link.</p>
        <Button variant="secondary" onClick={() => setSentTo(null)}>
          Use a different email
        </Button>
      </div>
    );
  }

  return (
    <form ref={form} onSubmit={sendLink} noValidate className="space-y-5">
      <Script src="https://challenges.cloudflare.com/turnstile/v0/api.js" async defer />
      {error && <Notice tone="error" title={error} />}
      {magicLinkEnabled && (
        <>
          <Field label="Work email" error={fieldError}>
            <Input type="email" autoComplete="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@company.ae" className="h-12 rounded-lg px-4 text-[15px]" />
          </Field>
          {termsBox}
          <Button type="submit" busy={busy === "email"} disabled={busy !== null} className="h-12 w-full rounded-lg text-[15px] font-semibold shadow-[inset_0_-2px_0_rgb(0_0_0/0.15)]">
            {cta ?? "Email me a sign-in link"}
          </Button>
        </>
      )}
      {googleEnabled && (
        <>
          {!magicLinkEnabled && termsBox}
          {magicLinkEnabled && (
            <div className="flex items-center gap-3 text-xs text-muted" aria-hidden>
              <span className="h-px flex-1 bg-line" />
              or
              <span className="h-px flex-1 bg-line" />
            </div>
          )}
          <Button variant="secondary" onClick={google} busy={busy === "google"} disabled={busy !== null} className="h-12 w-full rounded-lg text-[15px] font-semibold">
            <svg aria-hidden width="16" height="16" viewBox="0 0 48 48">
              <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.6 13.2l7.9 6.2C12.4 13.7 17.7 9.5 24 9.5z" />
              <path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.7 6C44 38 46.5 31.8 46.5 24.5z" />
              <path fill="#FBBC05" d="M10.5 28.6c-.5-1.4-.8-3-.8-4.6s.3-3.2.8-4.6l-7.9-6.2C.9 16.6 0 20.2 0 24s.9 7.4 2.6 10.8l7.9-6.2z" />
              <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.7-6c-2.1 1.4-4.9 2.3-8.2 2.3-6.3 0-11.6-4.2-13.5-9.9l-7.9 6.2C6.6 42.6 14.6 48 24 48z" />
            </svg>
            {mode === "sign-up" ? "Sign up with Google" : "Continue with Google"}
          </Button>
        </>
      )}
      <div className="cf-turnstile min-h-[65px]" data-sitekey={siteKey} data-action={TURNSTILE_ACTION} data-size="flexible" />
    </form>
  );
}
