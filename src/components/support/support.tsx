"use client";
// Support request UI shared by the customer app and Admin → Support. Message text is shown as plain
// text (never HTML or Markdown); files open through the private attachment routes.
import { CheckCircle2, FileText, ImageIcon, Lock, Paperclip, RotateCcw, Send, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useRef, useState } from "react";
import { Button, Icon, Notice, Select, StatusBadge, Textarea, cx, type StatusTone } from "@/components/ui";
import { formatBytes } from "@/lib/format";
import { SUPPORT_CATEGORIES, SUPPORT_LIMITS, type SupportStatus } from "@/lib/support/model";

export const STATUS_TONE: Record<SupportStatus, StatusTone> = { open: "info", waiting_on_customer: "warn", resolved: "ok" };

export type ThreadMessage = {
  id: string;
  author: string;
  fromUs: boolean;
  internal: boolean;
  body: string;
  when: string;
  iso: string;
  attachments: { id: string; file_name: string; mime: string; bytes: number }[];
};

export function Thread({ messages, attachmentBase }: { messages: ThreadMessage[]; attachmentBase: string }) {
  return (
    <ol className="space-y-3" aria-label="Conversation">
      {messages.map((m) => (
        <li
          key={m.id}
          className={cx(
            "rounded-xl border p-4",
            m.internal ? "border-amber-300 bg-amber-50" : m.fromUs ? "border-[#cfe6d8] bg-[#f3faf5]" : "border-line bg-white",
          )}
        >
          <div className="mb-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px]">
            <span className="font-semibold text-ink">{m.author}</span>
            {m.internal && (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[12px] font-medium text-amber-900">
                <Icon icon={Lock} className="h-3 w-3" />
                Internal note, not visible to the customer
              </span>
            )}
            <time dateTime={m.iso} className="text-muted">
              {m.when}
            </time>
          </div>
          <p className="whitespace-pre-wrap break-words text-[14.5px] leading-relaxed text-ink">{m.body}</p>
          {m.attachments.length > 0 && (
            <ul className="mt-3 flex flex-wrap gap-2" aria-label="Attachments">
              {m.attachments.map((a) => (
                <li key={a.id}>
                  <a
                    href={`${attachmentBase}/${a.id}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex max-w-[260px] items-center gap-2 rounded-lg border border-line bg-white px-3 py-1.5 text-[13px] hover:border-brand-green"
                  >
                    <Icon icon={a.mime === "application/pdf" ? FileText : ImageIcon} className="h-4 w-4 shrink-0 text-brand-green" />
                    <span className="truncate">{a.file_name}</span>
                    <span className="shrink-0 text-muted">{formatBytes(a.bytes)}</span>
                  </a>
                </li>
              ))}
            </ul>
          )}
        </li>
      ))}
    </ol>
  );
}

/** File picker: at most 5 PNG/JPEG/WebP/PDF files of 10 MB each (checked again on the server from the bytes). */
function FilePicker({ files, setFiles, setError }: { files: File[]; setFiles: (f: File[]) => void; setError: (e: string | null) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const id = useId();
  const add = (picked: FileList | null) => {
    if (!picked) return;
    const next = [...files, ...Array.from(picked)];
    if (next.length > SUPPORT_LIMITS.filesPerMessage) return setError(`Attach at most ${SUPPORT_LIMITS.filesPerMessage} files.`);
    const big = next.find((f) => f.size > SUPPORT_LIMITS.fileBytes);
    if (big) return setError(`"${big.name}" is over 10 MB.`);
    setError(null);
    setFiles(next);
  };
  return (
    <div>
      <input
        ref={input}
        id={id}
        type="file"
        multiple
        accept="image/png,image/jpeg,image/webp,application/pdf"
        className="hidden"
        tabIndex={-1}
        aria-hidden
        onChange={(e) => {
          add(e.target.files);
          e.target.value = "";
        }}
      />
      <Button type="button" variant="secondary" size="sm" onClick={() => input.current?.click()} disabled={files.length >= SUPPORT_LIMITS.filesPerMessage}>
        <Icon icon={Paperclip} className="h-4 w-4" />
        Attach files
      </Button>
      <span className="ms-2 text-[12.5px] text-muted">Images or PDFs, up to 5 files of 10 MB each</span>
      {files.length > 0 && (
        <ul className="mt-2 flex flex-wrap gap-2" aria-label="Files to attach">
          {files.map((f, i) => (
            <li key={`${f.name}-${i}`} className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-white py-1 pe-1 ps-2.5 text-[13px]">
              <span className="max-w-[200px] truncate">{f.name}</span>
              <span className="text-muted">{formatBytes(f.size)}</span>
              <button type="button" aria-label={`Remove ${f.name}`} onClick={() => setFiles(files.filter((_, j) => j !== i))} className="grid h-6 w-6 place-items-center rounded hover:bg-mint">
                <Icon icon={X} className="h-3.5 w-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

async function post(url: string, fields: Record<string, string>, files: File[] = []) {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) fd.set(k, v);
  for (const f of files) fd.append("files", f);
  const res = await fetch(url, { method: "POST", body: fd });
  const j = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string; id?: string };
  if (!res.ok || !j.ok) throw new Error(j.error ?? "Something went wrong. Try again.");
  return j;
}

// ---------- customer ----------

export function NewRequestForm({ workspaceId }: { workspaceId: string }) {
  const router = useRouter();
  const [subject, setSubject] = useState("");
  const [category, setCategory] = useState("");
  const [body, setBody] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const ids = { subject: useId(), category: useId(), body: useId() };
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const r = await post("/api/app/support", { op: "create", workspaceId, subject, category, body }, files);
      router.push(`/app/support/${r.id}`);
      router.refresh();
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };
  const label = "mb-1.5 block text-[13.5px] font-semibold text-ink";
  return (
    <form onSubmit={submit} className="space-y-5 rounded-[14px] border border-line bg-white p-5 sm:p-6" aria-label="New support request">
      <div>
        <label htmlFor={ids.category} className={label}>
          What is it about?
        </label>
        <Select id={ids.category} value={category} onChange={(e) => setCategory(e.target.value)} required>
          <option value="" disabled>
            Choose a topic
          </option>
          {SUPPORT_CATEGORIES.map((c) => (
            <option key={c.id} value={c.id}>
              {c.label}
            </option>
          ))}
        </Select>
      </div>
      <div>
        <label htmlFor={ids.subject} className={label}>
          Subject
        </label>
        <input
          id={ids.subject}
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          required
          minLength={SUPPORT_LIMITS.subjectMin}
          maxLength={SUPPORT_LIMITS.subjectMax}
          placeholder="A short summary, e.g. Export is missing phone numbers"
          className="h-10 w-full rounded-lg border border-line-strong bg-white px-3 text-[14.5px] focus:border-brand-green focus:outline-none focus:ring-2 focus:ring-brand-green/30"
        />
      </div>
      <div>
        <label htmlFor={ids.body} className={label}>
          Message
        </label>
        <Textarea id={ids.body} value={body} onChange={(e) => setBody(e.target.value)} required rows={8} maxLength={SUPPORT_LIMITS.bodyMax} placeholder="What happened, what you expected, and where (a link or search helps)." />
        <p className="mt-1 text-[12.5px] text-muted">Please don&rsquo;t include passwords or payment card numbers.</p>
      </div>
      <FilePicker files={files} setFiles={setFiles} setError={setError} />
      {error && <Notice tone="error">{error}</Notice>}
      <div className="flex justify-end">
        <Button type="submit" disabled={busy}>
          <Icon icon={Send} className="h-4 w-4" />
          {busy ? "Sending…" : "Send request"}
        </Button>
      </div>
    </form>
  );
}

export function CustomerReply({ ticketId, status }: { ticketId: string; status: SupportStatus }) {
  const router = useRouter();
  const [body, setBody] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const id = useId();
  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
      router.refresh();
      return true;
    } catch (err) {
      setError((err as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  };
  return (
    <form
      aria-label="Reply"
      className="space-y-3 rounded-[14px] border border-line bg-white p-4 sm:p-5"
      onSubmit={async (e) => {
        e.preventDefault();
        if (await run(() => post("/api/app/support", { op: "reply", ticketId, body }, files))) {
          setBody("");
          setFiles([]);
        }
      }}
    >
      <label htmlFor={id} className="block text-[13.5px] font-semibold">
        {status === "resolved" ? "Need more help? Reply to reopen this request" : "Reply"}
      </label>
      <Textarea id={id} value={body} onChange={(e) => setBody(e.target.value)} rows={5} required maxLength={SUPPORT_LIMITS.bodyMax} />
      <FilePicker files={files} setFiles={setFiles} setError={setError} />
      {error && <Notice tone="error">{error}</Notice>}
      <div className="flex flex-wrap items-center justify-between gap-2">
        {status === "resolved" ? (
          <Button type="button" variant="secondary" size="sm" disabled={busy} onClick={() => run(() => post("/api/app/support", { op: "status", ticketId, to: "open" }))}>
            <Icon icon={RotateCcw} className="h-4 w-4" />
            Reopen
          </Button>
        ) : (
          <Button type="button" variant="secondary" size="sm" disabled={busy} onClick={() => run(() => post("/api/app/support", { op: "status", ticketId, to: "resolved" }))}>
            <Icon icon={CheckCircle2} className="h-4 w-4" />
            Mark as resolved
          </Button>
        )}
        <Button type="submit" disabled={busy}>
          <Icon icon={Send} className="h-4 w-4" />
          {busy ? "Sending…" : "Send reply"}
        </Button>
      </div>
    </form>
  );
}

// ---------- admin ----------

export function AdminReply({ ticketId }: { ticketId: string }) {
  const router = useRouter();
  const [body, setBody] = useState("");
  const [note, setNote] = useState(false);
  const [status, setStatus] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const ids = { body: useId(), status: useId() };
  return (
    <form
      aria-label="Reply to the customer"
      className={cx("space-y-3 rounded border p-4", note ? "border-amber-300 bg-amber-50" : "border-line bg-white")}
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setError(null);
        try {
          await post("/api/admin/support", { op: note ? "note" : "reply", ticketId, body, status }, files);
          setBody("");
          setFiles([]);
          setStatus("");
          router.refresh();
        } catch (err) {
          setError((err as Error).message);
        } finally {
          setBusy(false);
        }
      }}
    >
      <div role="radiogroup" aria-label="Message type" className="inline-flex rounded-lg border border-line bg-white p-0.5 text-sm">
        {[
          [false, "Reply to customer"],
          [true, "Internal note"],
        ].map(([v, l]) => (
          <button key={String(v)} type="button" role="radio" aria-checked={note === v} onClick={() => setNote(v as boolean)} className={cx("rounded-md px-3 py-1.5", note === v ? "bg-brand-green text-white" : "text-ink hover:bg-mint")}>
            {l as string}
          </button>
        ))}
      </div>
      <label htmlFor={ids.body} className="sr-only">
        {note ? "Internal note" : "Reply"}
      </label>
      <Textarea id={ids.body} value={body} onChange={(e) => setBody(e.target.value)} rows={6} required maxLength={SUPPORT_LIMITS.bodyMax} placeholder={note ? "Only admins see this." : "The customer sees this and gets an email with a link."} />
      <FilePicker files={files} setFiles={setFiles} setError={setError} />
      {error && <Notice tone="error">{error}</Notice>}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <label htmlFor={ids.status} className="mb-1 block text-xs font-medium text-muted">
            Then set status to
          </label>
          <Select id={ids.status} value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">{note ? "Leave as it is" : "Waiting on customer (default)"}</option>
            <option value="open">Open</option>
            <option value="waiting_on_customer">Waiting on customer</option>
            <option value="resolved">Resolved</option>
          </Select>
        </div>
        <Button type="submit" disabled={busy}>
          <Icon icon={note ? Lock : Send} className="h-4 w-4" />
          {busy ? "Saving…" : note ? "Add note" : "Send reply"}
        </Button>
      </div>
    </form>
  );
}

export function AdminControls({ ticketId, status, priority, assignedToMe, assigned }: { ticketId: string; status: string; priority: string; assignedToMe: boolean; assigned: string | null }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const ids = { status: useId(), priority: useId() };
  const update = async (fields: Record<string, string>) => {
    setBusy(true);
    setError(null);
    try {
      await post("/api/admin/support", { op: "update", ticketId, ...fields });
      router.refresh();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="space-y-3">
      <div>
        <label htmlFor={ids.status} className="mb-1 block text-xs font-medium text-muted">
          Status
        </label>
        <Select id={ids.status} value={status} disabled={busy} onChange={(e) => update({ status: e.target.value })}>
          <option value="open">Open</option>
          <option value="waiting_on_customer">Waiting on customer</option>
          <option value="resolved">Resolved</option>
        </Select>
      </div>
      <div>
        <label htmlFor={ids.priority} className="mb-1 block text-xs font-medium text-muted">
          Priority
        </label>
        <Select id={ids.priority} value={priority} disabled={busy} onChange={(e) => update({ priority: e.target.value })}>
          <option value="low">Low</option>
          <option value="normal">Normal</option>
          <option value="high">High</option>
          <option value="urgent">Urgent</option>
        </Select>
      </div>
      <div>
        <p className="mb-1 text-xs font-medium text-muted">Assigned to</p>
        <p className="mb-2 truncate text-sm">{assigned ?? "Nobody"}</p>
        <Button type="button" size="sm" variant="secondary" disabled={busy} onClick={() => update({ assignee: assignedToMe ? "none" : "me" })}>
          {assignedToMe ? "Unassign me" : "Assign to me"}
        </Button>
      </div>
      {error && <Notice tone="error">{error}</Notice>}
    </div>
  );
}

export function SupportStatus({ status, labels }: { status: SupportStatus; labels: Record<SupportStatus, string> }) {
  return <StatusBadge tone={STATUS_TONE[status]}>{labels[status]}</StatusBadge>;
}
