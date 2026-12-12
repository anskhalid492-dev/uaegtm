"use client";

import QRCode from "qrcode";
import { useState } from "react";
import { inputClass, primaryButtonClass, secondaryButtonClass } from "@/components/admin/auth-frame";
import { b64urlEncode, randomBytes } from "@/lib/admin/auth/encoding";
import { hashPassword, MIN_PASSWORD_LENGTH } from "@/lib/admin/auth/password";
import { generateTotpSecret, totpUri, verifyTotp } from "@/lib/admin/auth/totp";

type Keys = { totpSecret: string; sessionSecret: string; qr: string };

export function SetupWizard({ email }: { email: string }) {
  const [keys, setKeys] = useState<Keys | null>(null);
  const [codeOk, setCodeOk] = useState(false);
  const [passwordHash, setPasswordHash] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function generate() {
    const totpSecret = generateTotpSecret();
    const qr = await QRCode.toDataURL(totpUri(totpSecret, email), { margin: 1, width: 220 });
    setKeys({ totpSecret, sessionSecret: b64urlEncode(randomBytes(32)), qr });
    setCodeOk(false);
    setPasswordHash(null);
    setError(null);
  }

  async function checkCode(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!keys) return;
    const code = String(new FormData(e.currentTarget).get("code") ?? "");
    const res = await verifyTotp(keys.totpSecret, code, Date.now());
    setCodeOk(res.ok);
    setError(res.ok ? null : "That code doesn't match. Check that your phone's clock is set automatically, then try the newest code.");
  }

  async function makeHash(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const pw = String(f.get("password") ?? "");
    if (pw.length < MIN_PASSWORD_LENGTH) return setError(`Use at least ${MIN_PASSWORD_LENGTH} characters.`);
    if (pw !== String(f.get("confirm") ?? "")) return setError("The two passwords don't match.");
    setBusy(true);
    setError(null);
    setPasswordHash(await hashPassword(pw));
    setBusy(false);
  }

  return (
    <div className="space-y-10 text-sm">
      <Step n={1} title="Connect your authenticator app">
        <p className="text-muted">
          Admin account: <span className="font-medium text-ink">{email}</span>
        </p>
        {!keys ? (
          <button type="button" onClick={generate} className={primaryButtonClass}>
            Create authenticator key
          </button>
        ) : (
          <div className="space-y-3">
            {/* eslint-disable-next-line @next/next/no-img-element -- local data: URL QR code, nothing to optimise */}
            <img src={keys.qr} alt="QR code for your authenticator app" width={220} height={220} className="rounded border border-line" />
            <p className="text-muted">
              In Authy, tap <span className="text-ink">+</span> (Add account) and scan this code. Can&apos;t scan? Enter this key instead:
            </p>
            <code className="block break-all rounded bg-surface px-3 py-2 font-mono text-xs">{keys.totpSecret}</code>
          </div>
        )}
      </Step>

      {keys && (
        <Step n={2} title="Check the code">
          <form onSubmit={checkCode} className="flex gap-2">
            <input
              name="code"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="\d{6}"
              maxLength={6}
              required
              placeholder="6-digit code"
              className={`${inputClass} font-mono tracking-[0.3em]`}
            />
            <button type="submit" className={secondaryButtonClass}>
              Check
            </button>
          </form>
          {codeOk && <p className="text-brand-green-hover">Code accepted. Your authenticator app is connected.</p>}
        </Step>
      )}

      {codeOk && (
        <Step n={3} title="Choose a password">
          <form onSubmit={makeHash} className="space-y-3">
            <input name="password" type="password" required autoComplete="new-password" placeholder={`At least ${MIN_PASSWORD_LENGTH} characters`} className={inputClass} />
            <input name="confirm" type="password" required autoComplete="new-password" placeholder="Type it again" className={inputClass} />
            <button type="submit" disabled={busy} className={primaryButtonClass}>
              {busy ? "Securing…" : "Create secrets"}
            </button>
          </form>
          <p className="text-muted">Use a password manager. Your password is hashed in this browser and never leaves it.</p>
        </Step>
      )}

      {error && (
        <p role="alert" className="rounded border border-danger bg-danger-tint px-3 py-2 text-danger">
          {error}
        </p>
      )}

      {keys && codeOk && passwordHash && (
        <Step n={4} title="Add three secrets to the uaegtm Worker">
          <p className="text-muted">
            Cloudflare dashboard → Workers &amp; Pages → <span className="text-ink">uaegtm</span> → Settings → Variables and Secrets → Add. Set
            the type to <span className="text-ink">Secret</span> for each one. Don&apos;t paste these anywhere else, including chat.
          </p>
          <SecretRow name="ADMIN_TOTP_SECRET" value={keys.totpSecret} />
          <SecretRow name="ADMIN_PASSWORD_HASH" value={passwordHash} />
          <SecretRow name="ADMIN_SESSION_SECRET" value={keys.sessionSecret} />
          <p className="text-muted">
            After saving all three, open <span className="text-ink">uaegtm.com/admin/login</span>. This setup page then stops working.
            If you reload before saving, start again: the values above aren&apos;t stored anywhere.
          </p>
        </Step>
      )}
    </div>
  );
}

function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="font-medium">
        <span className="mr-2 text-subtle">{n}.</span>
        {title}
      </h2>
      {children}
    </section>
  );
}

function SecretRow({ name, value }: { name: string; value: string }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }
  return (
    <div className="space-y-1.5 rounded border border-line p-3">
      <div className="flex items-center justify-between gap-3">
        <span className="font-mono text-xs font-medium">{name}</span>
        <button type="button" onClick={copy} className={secondaryButtonClass}>
          {copied ? "Copied" : "Copy value"}
        </button>
      </div>
      <code className="block break-all font-mono text-xs text-muted">{value}</code>
    </div>
  );
}
