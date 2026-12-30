"use client";
// Website contact and data removal forms (C-138). Both post to /api/contact. A message is reported as sent
// only when the server says the email was accepted; otherwise the visitor gets the contact address instead.
import Script from "next/script";
import { ArrowRight, CheckCircle2, Loader2, Mail } from "lucide-react";
import { useRef, useState, type ReactNode } from "react";
import { cx } from "@/components/ui";
import { ENQUIRIES, REQUEST_TYPES } from "@/lib/legal/pages";

type Errors = Record<string, string>;
type State = { kind: "idle" } | { kind: "sending" } | { kind: "sent" } | { kind: "failed"; text: string };

declare global {
  interface Window {
    turnstile?: { reset: (widget?: string) => void };
  }
}

const INPUT = "mt-2 block w-full rounded-xl border border-black/15 bg-white px-4 py-3 text-[15px] text-black placeholder:text-black/40 focus:border-olive focus:outline-none focus:ring-2 focus:ring-olive/25 aria-[invalid=true]:border-[#B42318]";

function Field({ id, label, hint, error, optional, children }: { id: string; label: string; hint?: string; error?: string; optional?: boolean; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="text-[14px] font-semibold text-black">
        {label}
        {optional && <span className="ml-1.5 font-normal text-cream-muted">(optional)</span>}
      </label>
      {hint && <p id={`${id}-hint`} className="mt-1 text-[13px] leading-5 text-cream-muted">{hint}</p>}
      {children}
      {error && <p id={`${id}-error`} className="mt-1.5 text-[13px] font-medium text-[#B42318]">{error}</p>}
    </div>
  );
}

const aria = (id: string, errors: Errors, hint?: boolean) => ({
  id,
  name: id,
  "aria-invalid": errors[id] ? true : undefined,
  "aria-describedby": [hint ? `${id}-hint` : "", errors[id] ? `${id}-error` : ""].filter(Boolean).join(" ") || undefined,
});

function useSubmit(form: "contact" | "removal", contact: string) {
  const ref = useRef<HTMLFormElement>(null);
  const [errors, setErrors] = useState<Errors>({});
  const [state, setState] = useState<State>({ kind: "idle" });
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const body: Record<string, unknown> = { form, turnstile: fd.get("cf-turnstile-response")?.toString() ?? "" };
    for (const [k, v] of fd.entries()) if (k !== "cf-turnstile-response") body[k] = typeof v === "string" ? v : "";
    if (form === "removal") body.authority = fd.get("authority") === "on";
    setState({ kind: "sending" });
    setErrors({});
    const res = await fetch("/api/contact", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
    const data = ((await res?.json().catch(() => ({}))) ?? {}) as { ok?: boolean; error?: string; errors?: { field: string; error: string }[] };
    if (res?.ok && data.ok) {
      setState({ kind: "sent" });
      ref.current?.reset();
      return;
    }
    window.turnstile?.reset();
    if (data.error === "invalid" && data.errors) {
      setErrors(Object.fromEntries(data.errors.map((x) => [x.field, x.error])));
      setState({ kind: "idle" });
      ref.current?.querySelector<HTMLElement>(`[name="${data.errors[0].field}"]`)?.focus();
      return;
    }
    const text =
      data.error === "captcha" ? "We couldn't confirm you're human. Wait for the security check to finish, then send again."
      : data.error === "rate_limited" ? `You've sent several messages in the last hour. Wait a while, or email ${contact} directly.`
      : `We couldn't send your message from this page. Email ${contact} instead and we'll reply from there.`;
    setState({ kind: "failed", text });
  }
  return { ref, errors, state, submit, reset: () => setState({ kind: "idle" }) };
}

function Sent({ title, line, onAgain }: { title: string; line: string; onAgain: () => void }) {
  return (
    <div role="status" className="rounded-[24px] border border-olive/20 bg-sage-light p-8 text-center">
      <CheckCircle2 size={36} aria-hidden className="mx-auto text-olive" />
      <h3 className="mt-4 text-[20px] font-semibold text-black">{title}</h3>
      <p className="mx-auto mt-2 max-w-[28rem] text-[15px] leading-7 text-black/75">{line}</p>
      <button type="button" onClick={onAgain} className="mt-6 text-[14px] font-semibold text-olive underline underline-offset-4">Send another</button>
    </div>
  );
}

function Footer({ state, label, siteKey, contact, note }: { state: State; label: string; siteKey: string; contact: string; note: ReactNode }) {
  return (
    <>
      {siteKey && <div className="min-w-0 max-w-full overflow-hidden"><div className="cf-turnstile min-h-[65px]" data-sitekey={siteKey} data-action="contact" data-size="flexible" /></div>}
      {state.kind === "failed" && (
        <p role="alert" className="flex gap-3 rounded-2xl border border-[#B42318]/25 bg-[#FEF3F2] px-4 py-3 text-[14px] leading-6 text-[#7A271A]">
          <Mail size={17} aria-hidden className="mt-0.5 shrink-0" />
          <span>{state.text} <a href={`mailto:${contact}`} className="font-semibold underline underline-offset-4">{contact}</a></span>
        </p>
      )}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="max-w-[30rem] text-[13px] leading-5 text-cream-muted">{note}</p>
        <button type="submit" disabled={state.kind === "sending"} className="pill pill-olive pill-lg disabled:opacity-70">
          {state.kind === "sending" ? <><Loader2 size={17} aria-hidden className="animate-spin" />Sending…</> : <>{label}<ArrowRight size={17} aria-hidden /></>}
        </button>
      </div>
    </>
  );
}

export function ContactForm({ siteKey, contact, initialEnquiry }: { siteKey: string; contact: string; initialEnquiry?: string }) {
  const { ref, errors, state, submit, reset } = useSubmit("contact", contact);
  const f = { errors, state };
  if (state.kind === "sent") return <Sent title="Message sent" line={`Thanks. Your message reached the UAEGTM team, and we'll reply to the email address you gave. If it's urgent, you can also write to ${contact}.`} onAgain={reset} />;
  return (
    <form ref={ref} onSubmit={submit} noValidate className="space-y-5" aria-label="Contact UAEGTM">
      <Script src="https://challenges.cloudflare.com/turnstile/v0/api.js" async defer />
      <div className="grid gap-5 sm:grid-cols-2">
        <Field id="name" label="Full name" error={f.errors.name}><input {...aria("name", f.errors)} autoComplete="name" required className={INPUT} /></Field>
        <Field id="email" label="Work email" error={f.errors.email}><input {...aria("email", f.errors)} type="email" autoComplete="email" required className={INPUT} /></Field>
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field id="company" label="Company" optional error={f.errors.company}><input {...aria("company", f.errors)} autoComplete="organization" className={INPUT} /></Field>
        <Field id="enquiry" label="What is it about?" error={f.errors.enquiry}>
          <select {...aria("enquiry", f.errors)} defaultValue={ENQUIRIES.some((e) => e.id === initialEnquiry) ? initialEnquiry : ""} required className={INPUT}>
            <option value="" disabled>Choose a topic</option>
            {ENQUIRIES.map((e) => <option key={e.id} value={e.id}>{e.label}</option>)}
          </select>
        </Field>
      </div>
      <Field id="subject" label="Subject" error={f.errors.subject}><input {...aria("subject", f.errors)} required maxLength={150} className={INPUT} /></Field>
      <Field id="message" label="Message" error={f.errors.message}><textarea {...aria("message", f.errors)} required rows={6} maxLength={5000} className={cx(INPUT, "resize-y")} /></Field>
      <Footer state={f.state} label="Send message" siteKey={siteKey} contact={contact} note={<>We use these details only to answer you. See our <a href="/privacy-policy" className="font-semibold text-olive underline underline-offset-4">Privacy Policy</a>.</>} />
    </form>
  );
}

export function RemovalForm({ siteKey, contact }: { siteKey: string; contact: string }) {
  const { ref, errors, state, submit, reset } = useSubmit("removal", contact);
  const f = { errors, state };
  if (state.kind === "sent") return <Sent title="Request sent to our privacy team" line="We'll reply to the email address you gave, usually first to confirm the request is yours. Keep an eye on that inbox, including the spam folder." onAgain={reset} />;
  return (
    <form ref={ref} onSubmit={submit} noValidate className="not-prose space-y-5 rounded-[28px] border border-black/10 bg-white p-6 shadow-[0_30px_60px_-45px_rgb(48_52_45/0.5)] md:p-8" aria-label="Data removal request">
      <Script src="https://challenges.cloudflare.com/turnstile/v0/api.js" async defer />
      <Field id="requestType" label="What would you like us to do?" error={f.errors.requestType}>
        <select {...aria("requestType", f.errors)} defaultValue="" required className={INPUT}>
          <option value="" disabled>Choose a request</option>
          {REQUEST_TYPES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
        </select>
      </Field>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field id="name" label="Full name" error={f.errors.name}><input {...aria("name", f.errors)} autoComplete="name" required className={INPUT} /></Field>
        <Field id="email" label="Your email address" hint="We reply here to confirm the request." error={f.errors.email}><input {...aria("email", f.errors, true)} type="email" autoComplete="email" required className={INPUT} /></Field>
      </div>
      <fieldset className="rounded-2xl bg-[#FBF8F2] p-5">
        <legend className="px-1 text-[14px] font-semibold text-black">The record, if it&apos;s in UAEGTM</legend>
        <p className="mt-1 text-[13px] leading-5 text-cream-muted">Fill in what you know. It helps us find every record the request covers.</p>
        <div className="mt-4 grid gap-5 sm:grid-cols-2">
          <Field id="recordEmail" label="Email on the record" optional error={f.errors.recordEmail}><input {...aria("recordEmail", f.errors)} type="email" className={INPUT} /></Field>
          <Field id="recordPhone" label="Phone on the record" optional error={f.errors.recordPhone}><input {...aria("recordPhone", f.errors)} type="tel" inputMode="tel" className={INPUT} /></Field>
          <Field id="company" label="Company or business name" optional error={f.errors.company}><input {...aria("company", f.errors)} className={INPUT} /></Field>
          <Field id="recordUrl" label="Link to the record" optional error={f.errors.recordUrl}><input {...aria("recordUrl", f.errors)} type="url" placeholder="https://" className={INPUT} /></Field>
        </div>
      </fieldset>
      <Field id="country" label="Country you live in" optional hint="Tells us which privacy law applies to your request." error={f.errors.country}><input {...aria("country", f.errors, true)} autoComplete="country-name" className={INPUT} /></Field>
      <Field id="message" label="Details of your request" error={f.errors.message}><textarea {...aria("message", f.errors)} required rows={4} maxLength={5000} className={cx(INPUT, "resize-y")} /></Field>
      <div>
        <label className="flex items-start gap-3 text-[14px] leading-6 text-black">
          <input type="checkbox" name="authority" aria-invalid={f.errors.authority ? true : undefined} aria-describedby={f.errors.authority ? "authority-error" : undefined} className="mt-1 size-4 shrink-0 accent-[#244B3B]" />
          <span>The information is about me, or I have authority to make this request for the person or business it concerns.</span>
        </label>
        {f.errors.authority && <p id="authority-error" className="mt-1.5 text-[13px] font-medium text-[#B42318]">{f.errors.authority}</p>}
      </div>
      <Footer state={f.state} label="Send request" siteKey={siteKey} contact={contact} note={<>We use what you send only to handle this request and keep a record that we did. See our <a href="/privacy-policy" className="font-semibold text-olive underline underline-offset-4">Privacy Policy</a>.</>} />
    </form>
  );
}
