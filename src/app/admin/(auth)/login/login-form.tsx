"use client";

import { useRouter } from "next/navigation";
import Script from "next/script";
import { useState } from "react";
import { inputClass, primaryButtonClass } from "@/components/admin/auth-frame";

declare global {
  interface Window {
    turnstile?: { reset: (widget?: string) => void };
  }
}

export function LoginForm({ siteKey }: { siteKey: string }) {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const router = useRouter();

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/auth/login", { method: "POST", body: new FormData(e.currentTarget) });
      if (res.ok) {
        router.replace("/admin");
        router.refresh();
        return;
      }
      const data = (await res.json().catch(() => null)) as { error?: string } | null;
      setError(data?.error ?? "Sign-in failed. Try again.");
    } catch {
      setError("Couldn't reach the server. Check your connection and try again.");
    }
    // A Turnstile token works once, so get a fresh one for the next attempt.
    window.turnstile?.reset();
    setBusy(false);
  }

  return (
    <>
      <Script src="https://challenges.cloudflare.com/turnstile/v0/api.js" async defer />
      <form onSubmit={onSubmit} className="space-y-5">
        <label className="block space-y-1.5">
          <span className="text-sm font-medium">Email</span>
          <input name="email" type="email" required autoComplete="username" className={inputClass} />
        </label>
        <label className="block space-y-1.5">
          <span className="text-sm font-medium">Password</span>
          <input name="password" type="password" required autoComplete="current-password" className={inputClass} />
        </label>
        <label className="block space-y-1.5">
          <span className="text-sm font-medium">Authenticator code</span>
          <input
            name="code"
            required
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="\d{6}"
            maxLength={6}
            placeholder="123456"
            className={`${inputClass} font-mono tracking-[0.3em]`}
          />
        </label>

        <div className="cf-turnstile" data-sitekey={siteKey} data-action="admin-login" />

        {error && (
          <p role="alert" className="rounded border border-danger bg-danger-tint px-3 py-2 text-sm text-danger">
            {error}
          </p>
        )}

        <button type="submit" disabled={busy} className={`${primaryButtonClass} w-full`}>
          {busy ? "Signing in…" : "Sign in"}
        </button>
      </form>
    </>
  );
}
