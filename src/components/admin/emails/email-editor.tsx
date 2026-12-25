"use client";
// System email editor (C-140): edit the content an admin may change, see it rendered by the real email
// renderer at desktop or phone width (sample values, in a sandboxed frame), send a test to yourself, save a
// draft, publish, switch optional emails on or off, and restore earlier versions.
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Button, cx, Field, Input, Notice, StatusBadge, Textarea, useToast } from "@/components/ui";

export type EditorContent = { subject: string; preheader: string; heading: string; body: string; ctaLabel: string; ctaTarget: string; footer: string };
type Variable = { key: string; label: string; required: boolean; sample: string; url?: true };
type Revision = { version: number; content: EditorContent; by: string; note: string | null; at: string };

async function post(body: Record<string, unknown>) {
  try {
    const r = await fetch("/api/admin/emails", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    const d = (await r.json().catch(() => ({}))) as Record<string, unknown>;
    return r.ok ? { ok: true as const, data: d } : { ok: false as const, error: typeof d.error === "string" ? d.error : "That didn't work. Try again.", errors: (d.errors as string[] | undefined) ?? [] };
  } catch {
    return { ok: false as const, error: "Couldn't reach the server. Check your connection and try again.", errors: [] };
  }
}

const FIELDS: { key: keyof EditorContent; label: string; hint?: string; rows?: number }[] = [
  { key: "subject", label: "Subject" },
  { key: "preheader", label: "Preheader", hint: "The preview line inboxes show after the subject." },
  { key: "heading", label: "Heading" },
  { key: "body", label: "Body", hint: "Blank line between paragraphs. **bold** for emphasis. No HTML.", rows: 7 },
  { key: "ctaLabel", label: "Button label", hint: "Leave empty for no button." },
  { key: "ctaTarget", label: "Button link", hint: "One of this email's link variables, or a path such as /app/credits." },
  { key: "footer", label: "Footer line", rows: 2 },
];

export function EmailEditor(p: { id: string; mandatory: boolean; enabled: boolean; published: EditorContent; draft: EditorContent | null; defaults: EditorContent; variables: Variable[]; revisions: Revision[]; adminEmail: string }) {
  const router = useRouter();
  const { toast } = useToast();
  const [c, setC] = useState<EditorContent>(p.draft ?? p.published);
  const [width, setWidth] = useState<"desktop" | "mobile">("desktop");
  const [view, setView] = useState<"html" | "text">("html");
  const [preview, setPreview] = useState<{ subject: string; preheader: string; html: string; text: string } | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const changed = useMemo(() => JSON.stringify(c) !== JSON.stringify(p.published), [c, p.published]);

  // Re-render the preview shortly after each edit, with the same renderer the real emails use.
  useEffect(() => {
    const t = setTimeout(async () => {
      const r = await post({ op: "preview", id: p.id, content: c });
      if (r.ok) {
        setPreview(r.data as never);
        setErrors([]);
      } else setErrors(r.errors.length ? r.errors : [r.error]);
    }, 350);
    return () => clearTimeout(t);
  }, [c, p.id]);

  async function act(op: string, extra: Record<string, unknown> = {}, done?: string) {
    setBusy(op);
    const r = await post({ op, id: p.id, content: c, ...extra });
    setBusy(null);
    if (!r.ok) {
      setErrors(r.errors.length ? r.errors : [r.error]);
      return;
    }
    if (done) toast({ title: done, tone: "success" });
    router.refresh();
  }

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,26rem)_minmax(0,1fr)]">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2 rounded border border-line bg-white p-3 text-sm">
          {p.mandatory ? <StatusBadge tone="info">Required</StatusBadge> : <StatusBadge tone="neutral">Optional</StatusBadge>}
          {p.enabled ? <StatusBadge tone="ok">On</StatusBadge> : <StatusBadge tone="warn">Off</StatusBadge>}
          {p.mandatory ? <span className="text-xs text-muted">Needed for sign-in, security, account status or payments, so it can&apos;t be switched off.</span>
            : <Button size="sm" variant="secondary" busy={busy === "enable"} onClick={() => act("enable", { enabled: !p.enabled }, p.enabled ? "Email switched off" : "Email switched on")}>{p.enabled ? "Switch off" : "Switch on"}</Button>}
        </div>
        {errors.length > 0 && <Notice tone="error" title="Fix these before publishing">{errors.map((e) => <p key={e}>{e}</p>)}</Notice>}
        {FIELDS.map((f) => (
          <Field key={f.key} label={f.label} hint={f.hint}>
            {f.rows ? <Textarea rows={f.rows} value={c[f.key]} onChange={(e) => setC({ ...c, [f.key]: e.target.value })} /> : <Input value={c[f.key]} onChange={(e) => setC({ ...c, [f.key]: e.target.value })} />}
          </Field>
        ))}
        <div className="rounded border border-line bg-white p-3">
          <p className="text-xs font-semibold text-ink">Variables</p>
          <p className="mt-0.5 text-xs text-muted">Filled in from the event. Required ones must have a value or the email isn&apos;t sent.</p>
          <ul className="mt-2 flex flex-wrap gap-1.5">
            {p.variables.map((v) => (
              <li key={v.key}><button type="button" title={`${v.label}${v.required ? " (required)" : ""}. Sample: ${v.sample}`} onClick={() => navigator.clipboard?.writeText(`{{${v.key}}}`).then(() => toast({ title: `Copied {{${v.key}}}`, tone: "info" }))} className={cx("rounded border px-2 py-0.5 font-mono text-xs", v.required ? "border-brand-green/40 bg-brand-green/5" : "border-line")}>{`{{${v.key}}}`}</button></li>
            ))}
          </ul>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button busy={busy === "publish"} disabled={errors.length > 0} onClick={() => act("publish", {}, "Published")}>Publish</Button>
          <Button variant="secondary" busy={busy === "draft"} disabled={!changed} onClick={() => act("draft", {}, "Draft saved")}>Save draft</Button>
          <Button variant="secondary" busy={busy === "test"} disabled={errors.length > 0} onClick={() => act("test", {}, `Test sent to ${p.adminEmail}`)}>Send test to me</Button>
          <Button variant="quiet" onClick={() => setC(p.defaults)}>Use default text</Button>
        </div>
        {p.draft && <p className="text-xs text-muted">You&apos;re editing an unpublished draft. Customers still get the published version.</p>}
      </div>

      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div role="group" aria-label="Preview width" className="inline-flex rounded border border-line bg-white p-0.5 text-sm">
            {(["desktop", "mobile"] as const).map((w) => <button key={w} type="button" aria-pressed={width === w} onClick={() => setWidth(w)} className={cx("rounded px-3 py-1", width === w ? "bg-ink text-white" : "text-muted")}>{w === "desktop" ? "Desktop" : "Phone"}</button>)}
          </div>
          <div role="group" aria-label="Preview format" className="inline-flex rounded border border-line bg-white p-0.5 text-sm">
            {(["html", "text"] as const).map((v) => <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)} className={cx("rounded px-3 py-1", view === v ? "bg-ink text-white" : "text-muted")}>{v === "html" ? "Designed" : "Plain text"}</button>)}
          </div>
        </div>
        <div className="rounded border border-line bg-white">
          <div className="border-b border-line px-4 py-3 text-sm">
            <p><span className="text-muted">From</span> UAEGTM &lt;noreply@send.uaegtm.com&gt;</p>
            <p className="mt-0.5 font-semibold text-ink">{preview?.subject ?? "…"}</p>
            <p className="truncate text-xs text-muted">{preview?.preheader}</p>
          </div>
          <div className="flex justify-center bg-surface p-4">
            {view === "html"
              ? <iframe title="Email preview" sandbox="" srcDoc={preview?.html ?? ""} className="h-[46rem] rounded border border-line bg-white transition-all" style={{ width: width === "desktop" ? "100%" : 375, maxWidth: 680 }} />
              : <pre className="h-[46rem] w-full max-w-[680px] overflow-auto whitespace-pre-wrap rounded border border-line bg-white p-4 font-mono text-xs">{preview?.text}</pre>}
          </div>
        </div>
        <p className="text-xs text-muted">Preview uses sample values. Real emails use the values from the event, and links that only work for the recipient.</p>

        <section aria-labelledby="versions" className="rounded border border-line bg-white p-3">
          <h2 id="versions" className="text-sm font-semibold text-ink">Published versions</h2>
          {p.revisions.length === 0 ? <p className="mt-1 text-xs text-muted">Using the built-in default content. Publishing creates version 1.</p> : (
            <ul className="mt-2 divide-y divide-line text-sm">
              {p.revisions.map((r) => (
                <li key={r.version} className="flex items-center justify-between gap-3 py-2">
                  <span><span className="font-medium">v{r.version}</span> <span className="text-xs text-muted">{new Date(r.at).toLocaleString("en-GB", { timeZone: "Asia/Dubai" })} · {r.by}{r.note ? ` · ${r.note}` : ""}</span></span>
                  <span className="flex gap-1">
                    <Button size="sm" variant="quiet" onClick={() => setC(r.content)}>Load</Button>
                    <Button size="sm" variant="secondary" busy={busy === `restore-${r.version}`} onClick={async () => { setBusy(`restore-${r.version}`); const x = await post({ op: "restore", id: p.id, version: r.version }); setBusy(null); if (x.ok) { toast({ title: `Version ${r.version} restored`, tone: "success" }); router.refresh(); } else setErrors([x.error]); }}>Restore</Button>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
