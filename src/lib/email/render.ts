/**
 * The UAEGTM email design system (C-140, redesigned with the founder 2026-12-25): one table-based, inline-styled
 * shell that renders in Gmail, Outlook, Apple Mail and on phones, plus a plain-text twin for every message.
 * Quiet and professional: the current logo (Gateway icon + wordmark, email-logo@2x.png), a rule, the message,
 * an optional ruled summary table, one Olive Forest button with a fallback link, small print and a short footer.
 * Content is escaped, then **bold** is applied, then variable values (escaped) are filled in, so neither admin
 * text nor event data can ever become HTML. All important text stays readable with images blocked.
 */
import type { Content, Template } from "./templates";

export const BRAND = { forest: "#244B3B", charcoal: "#30342D", white: "#FFFFFF", page: "#F6F5F1", muted: "#6B7066", line: "#E7E5DE" } as const;
const FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif";

export type Vars = Record<string, string | number | null | undefined>;
export type Ctx = { siteUrl: string; appUrl: string; contactEmail: string };
export type Rendered = { subject: string; preheader: string; html: string; text: string };

export class MissingVariables extends Error {
  constructor(public keys: string[]) {
    super(`Missing email variables: ${keys.join(", ")}`);
  }
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const VAR = /\{\{\s*([a-z_]+)\s*\}\}/g;
const str = (x: Vars[string]) => (x === null || x === undefined ? "" : String(x));

/** Variables a piece of content uses. */
export const usedVariables = (s: string) => [...s.matchAll(VAR)].map((m) => m[1]);

/** Plain text: variables filled in, ** markers removed. */
const plainFill = (s: string, vars: Vars) => s.replace(/\*\*(.+?)\*\*/g, "$1").replace(VAR, (_, k: string) => str(vars[k]));
/** HTML: escape the template, bold it, then insert escaped values. */
const htmlFill = (s: string, vars: Vars) => esc(s).replace(/\*\*(.+?)\*\*/g, `<strong style="font-weight:600;color:${BRAND.charcoal}">$1</strong>`).replace(VAR, (_, k: string) => esc(str(vars[k])));

/** Where a call to action points: one of the template's URL variables, or a path on the app or the website. */
export function ctaUrl(t: Template, target: string, vars: Vars, ctx: Ctx): string | null {
  const m = target.trim().match(/^\{\{\s*([a-z_]+)\s*\}\}$/);
  if (m) {
    const def = t.variables.find((x) => x.key === m[1] && x.url);
    const value = str(vars[m[1]]);
    return def && /^https:\/\//.test(value) ? value : null;
  }
  if (!/^\/[a-z0-9\-/]*$/i.test(target.trim())) return null;
  const base = target.startsWith("/app") ? ctx.appUrl : ctx.siteUrl;
  return `${base.replace(/\/$/, "")}${target.trim()}`;
}

/** Checks the content against the template: every variable it uses must exist, and the link must be allowed. */
export function contentProblems(t: Template, c: Content): string[] {
  const known = new Set(t.variables.map((x) => x.key));
  const problems: string[] = [];
  for (const [field, value] of Object.entries(c)) for (const k of usedVariables(value)) if (!known.has(k)) problems.push(`${field} uses {{${k}}}, which this email doesn't have.`);
  if (!c.subject.trim()) problems.push("The subject can't be empty.");
  if (!c.heading.trim()) problems.push("The heading can't be empty.");
  if (!c.body.trim()) problems.push("The body can't be empty.");
  if (c.ctaLabel.trim() && !ctaUrl(t, c.ctaTarget, Object.fromEntries(t.variables.map((x) => [x.key, x.sample])), { siteUrl: "https://uaegtm.com", appUrl: "https://app.uaegtm.com", contactEmail: "" }))
    problems.push("The button link must be one of this email's link variables or a path such as /app/credits.");
  return problems;
}

export function render(t: Template, c: Content, vars: Vars, ctx: Ctx): Rendered {
  const missing = t.variables.filter((x) => x.required && !str(vars[x.key]).trim()).map((x) => x.key);
  if (missing.length) throw new MissingVariables(missing);
  const subject = plainFill(c.subject, vars).replace(/\s+/g, " ").trim().slice(0, 200);
  const preheader = plainFill(c.preheader, vars).replace(/\s+/g, " ").trim();
  const paragraphs = c.body.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
  const filled = paragraphs.filter((p) => plainFill(p, vars).trim());
  const rows = (t.details ?? []).filter(([, tpl]) => usedVariables(tpl).every((k) => str(vars[k]).trim()));
  const url = c.ctaLabel.trim() ? ctaUrl(t, c.ctaTarget, vars, ctx) : null;
  const site = ctx.siteUrl.replace(/\/$/, "");
  const P = `margin:0 0 16px;font:400 15px/24px ${FONT};color:${BRAND.charcoal}`;
  const cell = "padding:10px 0;border-bottom:1px solid " + BRAND.line;

  // A plain, quiet layout: logo, a thin rule, the message, an optional summary table, one button, the
  // notice as small print, and a short footer. One accent colour (the button); no badges or decoration.
  const html = `<!doctype html>
<html lang="en" xmlns="http://www.w3.org/1999/xhtml"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light"><title>${esc(subject)}</title>
<!--[if mso]><style>table,td,p,a,h1{font-family:Arial,sans-serif!important}</style><![endif]-->
<style>@media (max-width:600px){.u-pad{padding-left:24px!important;padding-right:24px!important}.u-btn a{display:block!important;text-align:center!important}}</style></head>
<body style="margin:0;padding:0;background:${BRAND.page};-webkit-text-size-adjust:100%">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:${BRAND.page}">${esc(preheader)}${"&#8199;&#65279;&#847; ".repeat(40)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${BRAND.page}"><tr><td align="center" style="padding:40px 12px">
<table role="presentation" width="560" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:560px;background:${BRAND.white};border:1px solid ${BRAND.line};border-radius:8px">
<tr><td style="padding:32px 40px 24px" class="u-pad"><a href="${esc(site)}" style="text-decoration:none"><img src="${esc(site)}/brand/email-logo@2x.png" width="118" height="32" alt="UAEGTM" style="display:block;border:0;height:32px;width:118px;font:700 18px ${FONT};color:${BRAND.forest}"></a></td></tr>
<tr><td style="padding:0 40px" class="u-pad"><div style="height:1px;line-height:1px;font-size:0;background:${BRAND.line}">&nbsp;</div></td></tr>
<tr><td style="padding:32px 40px 0" class="u-pad">
<h1 style="margin:0 0 16px;font:600 22px/30px ${FONT};color:${BRAND.charcoal}">${htmlFill(c.heading, vars)}</h1>
${filled.map((p) => `<p style="${P}">${htmlFill(p, vars)}</p>`).join("\n")}
${rows.length ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0 24px;border-top:1px solid ${BRAND.line}">
${rows.map(([label, tpl]) => `<tr><td style="${cell};font:400 14px/20px ${FONT};color:${BRAND.muted}">${esc(label)}</td><td align="right" style="${cell};font:500 14px/20px ${FONT};color:${BRAND.charcoal}">${htmlFill(tpl, vars)}</td></tr>`).join("\n")}
</table>` : ""}
${url ? `<table role="presentation" cellpadding="0" cellspacing="0" border="0" class="u-btn" style="margin:8px 0 24px"><tr><td style="background:${BRAND.forest};border-radius:6px">
<!--[if mso]><v:roundrect xmlns:v="urn:schemas-microsoft-com:vml" href="${esc(url)}" style="height:44px;v-text-anchor:middle;width:220px" arcsize="14%" fillcolor="${BRAND.forest}" stroke="f"><center style="color:#FFFFFF;font:600 15px Arial,sans-serif">${esc(c.ctaLabel)}</center></v:roundrect><![endif]-->
<!--[if !mso]><!--><a href="${esc(url)}" style="display:inline-block;padding:12px 22px;font:600 15px/20px ${FONT};color:${BRAND.white};text-decoration:none;border-radius:6px">${esc(c.ctaLabel)}</a><!--<![endif]-->
</td></tr></table>
<p style="margin:0 0 24px;font:400 13px/20px ${FONT};color:${BRAND.muted}">Or copy this link into your browser:<br><a href="${esc(url)}" style="color:${BRAND.forest};word-break:break-all">${esc(url)}</a></p>` : ""}
${t.notice ? `<p style="margin:0 0 24px;font:400 13px/20px ${FONT};color:${BRAND.muted}">${esc(t.notice)}</p>` : ""}
</td></tr>
<tr><td style="padding:0 40px 32px" class="u-pad"><p style="margin:0;padding-top:20px;border-top:1px solid ${BRAND.line};font:400 12px/18px ${FONT};color:${BRAND.muted}">${htmlFill(c.footer, vars)}</p></td></tr>
</table>
<table role="presentation" width="560" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:560px"><tr><td style="padding:20px 40px 0;font:400 12px/18px ${FONT};color:${BRAND.muted}" class="u-pad">
UAEGTM, sales and market intelligence for the UAE<br>
<a href="${esc(site)}/help" style="color:${BRAND.muted};text-decoration:underline">Help Center</a> &nbsp;|&nbsp; <a href="${esc(site)}/privacy-policy" style="color:${BRAND.muted};text-decoration:underline">Privacy Policy</a> &nbsp;|&nbsp; <a href="mailto:${esc(ctx.contactEmail)}" style="color:${BRAND.muted};text-decoration:underline">${esc(ctx.contactEmail)}</a>
</td></tr></table>
</td></tr></table></body></html>`;

  const text = [
    plainFill(c.heading, vars),
    "",
    ...filled.flatMap((p) => [plainFill(p, vars), ""]),
    ...(rows.length ? [...rows.map(([label, tpl]) => `${label}: ${plainFill(tpl, vars)}`), ""] : []),
    ...(url ? [`${c.ctaLabel}: ${url}`, ""] : []),
    ...(t.notice ? [t.notice, ""] : []),
    "—",
    plainFill(c.footer, vars),
    `UAEGTM · ${site} · ${ctx.contactEmail}`,
  ].join("\n");
  return { subject, preheader, html, text };
}

/** Sample values for previews and test emails (never real data). */
export const sampleVars = (t: Template): Vars => Object.fromEntries(t.variables.map((x) => [x.key, x.sample]));
