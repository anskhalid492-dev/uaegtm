/**
 * Contact and privacy request messages (C-138). Both forms post here; the message is emailed to the official
 * contact address (app setting contact_email) with Reply-To set to the sender. Nothing is stored in our
 * databases. Outside production Resend doesn't send (email.ts), so the endpoint says it couldn't send rather
 * than claiming success.
 */
import { ENQUIRIES, REQUEST_TYPES } from "./pages";

export type Message =
  | { form: "contact"; name: string; email: string; company: string; enquiry: (typeof ENQUIRIES)[number]["id"]; subject: string; message: string }
  | { form: "removal"; name: string; email: string; requestType: (typeof REQUEST_TYPES)[number]["id"]; recordEmail: string; recordPhone: string; company: string; recordUrl: string; country: string; message: string; authority: true };

export type Invalid = { field: string; error: string };

const EMAIL = /^[^\s@<>()[\]\\,;:"]{1,64}@[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)+$/;
const str = (v: unknown) => (typeof v === "string" ? v.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim() : "");
/** One line only: headers and subjects never carry line breaks. */
const line = (v: unknown, max: number) => str(v).replace(/\s+/g, " ").slice(0, max);

export function validate(b: Record<string, unknown>): { ok: true; m: Message } | { ok: false; errors: Invalid[] } {
  const errors: Invalid[] = [];
  const need = (field: string, v: string, label: string, min = 1) => { if (v.length < min) errors.push({ field, error: `Enter ${label}.` }); };
  const name = line(b.name, 120);
  const email = line(b.email, 254).toLowerCase();
  need("name", name, "your name", 2);
  if (!EMAIL.test(email)) errors.push({ field: "email", error: "Enter a valid email address." });

  if (b.form === "contact") {
    const enquiry = ENQUIRIES.find((e) => e.id === b.enquiry)?.id;
    if (!enquiry) errors.push({ field: "enquiry", error: "Choose what your message is about." });
    const subject = line(b.subject, 150);
    const message = str(b.message).slice(0, 5000);
    need("subject", subject, "a subject", 3);
    need("message", message, "a message of at least 10 characters", 10);
    if (errors.length) return { ok: false, errors };
    return { ok: true, m: { form: "contact", name, email, company: line(b.company, 150), enquiry: enquiry!, subject, message } };
  }
  if (b.form === "removal") {
    const requestType = REQUEST_TYPES.find((t) => t.id === b.requestType)?.id;
    if (!requestType) errors.push({ field: "requestType", error: "Choose the type of request." });
    const recordEmail = line(b.recordEmail, 254).toLowerCase();
    if (recordEmail && !EMAIL.test(recordEmail)) errors.push({ field: "recordEmail", error: "Enter a valid email address, or leave this empty." });
    const recordPhone = line(b.recordPhone, 40);
    if (recordPhone && !/^\+?[\d\s().-]{6,40}$/.test(recordPhone)) errors.push({ field: "recordPhone", error: "Enter a phone number with digits only, or leave this empty." });
    const recordUrl = line(b.recordUrl, 300);
    if (recordUrl && !/^https:\/\/[^\s]+$/i.test(recordUrl)) errors.push({ field: "recordUrl", error: "Enter a link starting with https://, or leave this empty." });
    const message = str(b.message).slice(0, 5000);
    need("message", message, "what you would like us to do (at least 10 characters)", 10);
    if (b.authority !== true) errors.push({ field: "authority", error: "Confirm that the information is yours or that you may act for its owner." });
    if (errors.length) return { ok: false, errors };
    return { ok: true, m: { form: "removal", name, email, requestType: requestType!, recordEmail, recordPhone, company: line(b.company, 150), recordUrl, country: line(b.country, 80), message, authority: true } };
  }
  return { ok: false, errors: [{ field: "form", error: "Unknown form." }] };
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** The email our team receives. Plain text plus escaped HTML; the sender's address goes in Reply-To only. */
export function composeEmail(m: Message): { subject: string; text: string; html: string } {
  const rows: [string, string][] =
    m.form === "contact"
      ? [["Enquiry", ENQUIRIES.find((e) => e.id === m.enquiry)!.label], ["Name", m.name], ["Email", m.email], ["Company", m.company || "—"], ["Subject", m.subject]]
      : [
          ["Request", REQUEST_TYPES.find((t) => t.id === m.requestType)!.label], ["Name", m.name], ["Email", m.email],
          ["Email on the record", m.recordEmail || "—"], ["Phone on the record", m.recordPhone || "—"], ["Company", m.company || "—"],
          ["Record link", m.recordUrl || "—"], ["Country or jurisdiction", m.country || "—"], ["Authority confirmed", "Yes"],
        ];
  const subject = m.form === "contact"
    ? `[Contact · ${ENQUIRIES.find((e) => e.id === m.enquiry)!.label}] ${m.subject}`
    : `[Privacy request · ${REQUEST_TYPES.find((t) => t.id === m.requestType)!.label}] ${m.name}`;
  const text = `${rows.map(([k, v]) => `${k}: ${v}`).join("\n")}\n\n${m.message}\n\n— Sent from the ${m.form === "contact" ? "contact" : "data removal"} form on the UAEGTM website. Reply to answer the sender.`;
  const html = `<table cellpadding="4" style="font:14px sans-serif">${rows.map(([k, v]) => `<tr><td style="color:#666">${esc(k)}</td><td>${esc(v)}</td></tr>`).join("")}</table><p style="font:14px sans-serif;white-space:pre-wrap">${esc(m.message)}</p><p style="font:12px sans-serif;color:#666">Sent from the ${m.form === "contact" ? "contact" : "data removal"} form on the UAEGTM website. Reply to answer the sender.</p>`;
  return { subject: subject.slice(0, 200), text, html };
}
