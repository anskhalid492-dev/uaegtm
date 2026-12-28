// Admin → System → General settings (admin redesign, 2026-12-28): one place that shows every platform
// setting with its real current value and where it is changed. Values are read from their authoritative
// source (app_settings rows through each feature's own reader, Worker variables, or constants in code).
// Nothing here writes: settings that can be edited are edited through their existing page and service,
// so there is never a second configuration source. Secrets are only ever reported as set / not set.
import { getAccess, PRODUCTION_ACTIVATION_APPROVED } from "@/lib/access/settings";
import { LOGIN_LIMITS } from "@/lib/admin/auth/login";
import { MIN_PASSWORD_LENGTH } from "@/lib/admin/auth/password";
import { SESSION_TTL_SECONDS } from "@/lib/admin/auth/session";
import { getAiSettings } from "@/lib/ai/settings";
import type { AppEnv } from "@/lib/app-env";
import { getBackupSettings } from "@/lib/backups/settings";
import { getStripeCredentials } from "@/lib/billing/credentials";
import { BILLING_LIVE_APPROVED, getBilling, PROVIDER_NAMES } from "@/lib/billing/settings";
import { expiryWords, getPolicies, getTrialSettings } from "@/lib/credits/settings";
import { currentPrice } from "@/lib/credits/prices";
import type { Db } from "@/lib/db/types";
import { EMAIL_FROM } from "@/lib/email";
import { credentialsConfigured, getGoogleSheetsSettings } from "@/lib/integrations/google/settings";
import { getLaunchControls } from "@/lib/launch/controls";
import { LEGAL_REVIEWED } from "@/lib/legal/details";
import { getMcpSettings, mcpEnvironmentAllowed } from "@/lib/mcp/settings";
import { REAL_DATA_PROCESSING_APPROVED } from "@/lib/normalize/batch";
import { getSeoSettings } from "@/lib/seo/settings";
import { getContactEmail } from "@/lib/settings/contact";
import { SITE_DEFAULTS } from "@/lib/site-defaults";

/**
 * Where a setting lives:
 * - here: edited on this settings page (through its existing service);
 * - page: edited on another admin page (linked);
 * - worker: a Cloudflare Worker variable or secret (changed in the Cloudflare dashboard);
 * - code: fixed in code; changing it is a reviewed code change with a decision-register entry;
 * - none: no backend exists yet, so there is nothing to change (shown as unavailable, never as a fake switch).
 */
export type Source = "here" | "page" | "worker" | "code" | "none";
export type Tone = "ok" | "warn" | "neutral" | "error";
export type SettingItem = { label: string; value: string; detail?: string; source: Source; href?: string; tone?: Tone };
export type SettingGroup = { title?: string; items: SettingItem[] };
export type SettingSection = { id: SectionId; title: string; summary: string; groups: SettingGroup[] };

export const SECTIONS = [
  ["platform", "Platform information"],
  ["branding", "Branding & appearance"],
  ["behaviour", "Platform behaviour"],
  ["security", "Security & access"],
  ["administrators", "Administrators & permissions"],
  ["notifications", "Notifications"],
  ["email", "Email configuration"],
  ["billing", "Billing defaults"],
  ["data", "Data & retention"],
  ["integrations", "Integrations & API"],
  ["localization", "Localization"],
  ["seo", "SEO & website defaults"],
  ["maintenance", "System maintenance"],
] as const;
export type SectionId = (typeof SECTIONS)[number][0];
export const sectionTitle = (id: string) => SECTIONS.find(([k]) => k === id)?.[1];
export const isSection = (id: string): id is SectionId => SECTIONS.some(([k]) => k === id);

export type CenterEnv = {
  APP_ENV?: string;
  PUBLIC_SITE_URL?: string;
  PUBLIC_APP_URL?: string;
  PUBLIC_ADMIN_URL?: string;
  ADMIN_AUTH_MODE?: string;
  ADMIN_EMAILS?: string;
  RESEND_API_KEY?: string;
  TURNSTILE_SITE_KEY?: string;
  TURNSTILE_SECRET_KEY?: string;
  CF_API_TOKEN?: string;
  CF_ACCOUNT_ID?: string;
  STRIPE_SECRET_KEY?: string;
  STRIPE_WEBHOOK_SECRET?: string;
  GOOGLE_SHEETS_CLIENT_ID?: string;
  GOOGLE_SHEETS_CLIENT_SECRET?: string;
  PRIVACY_HASH_KEY_1?: string;
  AI_CONFIG_KEY_1?: string;
  DB?: unknown;
  B2B_DB?: unknown;
  LOCAL_DB?: unknown;
  IDENTITY_DB?: unknown;
  KV?: unknown;
  FILES?: unknown;
  JOBS?: unknown;
};

/** Platform-level settings changes, for the change history. Content edits (articles, pages) are left out. */
export const SETTINGS_ACTIONS = [
  "settings.contact_email_changed",
  "settings.data_access_changed",
  "launch.controls_changed",
  "backup.settings_changed",
  "billing.settings_changed",
  "billing.stripe_key_set",
  "billing.stripe_key_cleared",
  "credits.trial_settings_changed",
  "credits.policies_changed",
  "credits.price_changed",
  "ai.settings_changed",
  "mcp.settings_changed",
  "google_sheets.settings_changed",
  "verification.settings_changed",
  "workspace.limits_changed",
  "seo.settings_changed",
  "seo.robots_changed",
  "blog.settings_changed",
  "help.settings_changed",
] as const;

const set = (v: unknown) => (typeof v === "string" ? v.length > 0 : Boolean(v));
const onOff = (v: boolean) => (v ? "On" : "Off");
const setTone = (v: boolean): Tone => (v ? "ok" : "warn");
const hours = (s: number) => `${s / 3600} hours`;

export type Center = {
  appEnv: AppEnv;
  sections: SettingSection[];
  lastChange: { at: string; by: string } | null;
  warnings: Array<{ text: string; href: string }>;
};

export async function readSettingsCenter(core: Db, env: CenterEnv, appEnv: AppEnv, now = new Date()): Promise<Center> {
  const [contact, launch, access, backups, billing, stripe, trial, policies, emailPrice, phonePrice, ai, mcp, sheets, seo, last, failures] = await Promise.all([
    getContactEmail(core),
    getLaunchControls(core, env),
    getAccess(core),
    getBackupSettings(core, appEnv),
    getBilling(core),
    getStripeCredentials(core),
    getTrialSettings(core),
    getPolicies(core),
    currentPrice(core, "b2b.email_reveal", now).catch(() => null),
    currentPrice(core, "b2b.phone_reveal", now).catch(() => null),
    getAiSettings(core),
    getMcpSettings(core),
    getGoogleSheetsSettings(core),
    getSeoSettings(core),
    core.prepare("SELECT updated_at AS at, updated_by AS by FROM app_settings ORDER BY updated_at DESC LIMIT 1").first<{ at: string; by: string }>(),
    core
      .prepare("SELECT COUNT(*) AS n FROM email_log WHERE status = 'failed' AND created_at >= ?")
      .bind(new Date(now.getTime() - 7 * 86_400_000).toISOString())
      .first<{ n: number }>()
      .catch(() => ({ n: 0 })),
  ]);

  const prod = appEnv === "production";
  const adminMode = env.ADMIN_AUTH_MODE ?? "not set";
  const adminEmails = (env.ADMIN_EMAILS ?? "").split(",").map((e) => e.trim()).filter(Boolean);
  const stripeSecret = Boolean(stripe.secret) || set(env.STRIPE_SECRET_KEY);
  const stripeWebhook = Boolean(stripe.webhook) || set(env.STRIPE_WEBHOOK_SECRET);
  const price = (p: Awaited<ReturnType<typeof currentPrice>>) =>
    p ? `${p.price.credits} credit${p.price.credits === 1 ? "" : "s"}${p.price.is_test ? " (test value)" : ""}${p.price.enabled ? "" : ", disabled"}` : "No price set";

  const sections: SettingSection[] = [
    {
      id: "platform",
      title: "Platform information",
      summary: "Names, addresses and the official contact used across the website, app, emails and legal pages.",
      groups: [
        {
          title: "Identity",
          items: [
            { label: "Platform name", value: SITE_DEFAULTS.name, source: "code", detail: "Used in page titles, emails and the logo." },
            { label: "Platform description", value: SITE_DEFAULTS.description, source: "code" },
            { label: "Company display name", value: "Not set", source: "code", detail: "The company isn't registered yet, so no legal name is shown anywhere (C-138).", tone: "neutral" },
          ],
        },
        {
          title: "Addresses",
          items: [
            { label: "Marketing website", value: env.PUBLIC_SITE_URL ?? "Not set (same address as the app)", source: "worker" },
            { label: "Customer app", value: env.PUBLIC_APP_URL ?? "Not set (same address as the website)", source: "worker" },
            { label: "Admin", value: env.PUBLIC_ADMIN_URL ?? "Not set (same address as the website)", source: "worker" },
          ],
        },
        {
          title: "Contact",
          items: [{ label: "Support and privacy contact", value: contact, source: "here", detail: "Shown on the website, legal pages, Help Center and emails." }],
        },
      ],
    },
    {
      id: "branding",
      title: "Branding & appearance",
      summary: "The approved logo set and palette. Logo files are generated from the brand scripts, never edited by hand.",
      groups: [
        {
          title: "Theme",
          items: [
            { label: "Brand colours", value: "Olive Forest, Sage, Warm Charcoal, Cream and White (C-102)", source: "code" },
            { label: "Default theme", value: "Light", source: "code", detail: "There is no dark theme; dark logo versions are for dark backgrounds only." },
            { label: "Email branding", value: "Gateway symbol and wordmark, approved palette", source: "page", href: "/admin/system-emails" },
          ],
        },
      ],
    },
    {
      id: "behaviour",
      title: "Platform behaviour",
      summary: "Who can register, sign in and use the customer app, and which features are switched on. Every switch is enforced on the server.",
      groups: [
        {
          title: "Customer access (Launch controls)",
          items: [
            { label: "Launch status", value: { prelaunch: "Pre-launch", private_beta: "Private beta", public: "Public" }[launch.status], source: "page", href: "/admin/launch-controls" },
            { label: "Customer sign-in", value: onOff(launch.customerSignIn), source: "page", href: "/admin/launch-controls", tone: launch.customerSignIn ? "ok" : "neutral" },
            { label: "Registration", value: { closed: "Closed", invite_only: "Invitation only", open: "Open" }[launch.registration], source: "page", href: "/admin/launch-controls" },
            { label: "Sign-in methods", value: [launch.magicLinkSignIn && "Email link", launch.googleSignIn && "Google"].filter(Boolean).join(", ") || "None", source: "page", href: "/admin/launch-controls" },
            { label: "Private beta access list", value: onOff(launch.privateBeta), source: "page", href: "/admin/launch-controls" },
            { label: "Maintenance mode", value: onOff(launch.maintenance), source: "page", href: "/admin/launch-controls", tone: launch.maintenance ? "warn" : "neutral" },
            { label: "Workspace creation and invitations", value: "Follow registration and launch controls", source: "code", detail: "Invitations never bypass launch controls (C-41)." },
          ],
        },
        {
          title: "Features",
          items: [
            { label: "Contact reveals", value: onOff(access.revealsEnabled), source: "page", href: "/admin/data-access", tone: access.revealsEnabled ? "ok" : "neutral" },
            { label: "Exports", value: onOff(access.exportsEnabled), source: "page", href: "/admin/data-access", tone: access.exportsEnabled ? "ok" : "neutral" },
            { label: "Habibi AI", value: ai.active ? `On (${ai.active === "openai" ? "OpenAI" : "Google Gemini"})` : "Off: no active provider", source: "page", href: "/admin/ai-integrations" },
            { label: "MCP server", value: mcpEnvironmentAllowed(appEnv) ? onOff(mcp.enabled) : "Not allowed in this environment", source: "page", href: "/admin/mcp" },
            { label: "Google Sheets exports", value: onOff(sheets.enabled), source: "page", href: "/admin/google-sheets" },
            { label: "Production activation of reveals and exports", value: PRODUCTION_ACTIVATION_APPROVED ? "Approved (C-148)" : "Locked", source: "code" },
            { label: "Real data processing", value: REAL_DATA_PROCESSING_APPROVED ? "Approved (C-148)" : "Synthetic data only", source: "code" },
            { label: "Onboarding", value: "Not configurable", source: "none", detail: "The onboarding steps are part of the app; there is no setting for them." },
          ],
        },
      ],
    },
    {
      id: "security",
      title: "Security & access",
      summary: "How admins sign in and the limits that protect sign-in. Secrets are only shown as set or not set.",
      groups: [
        {
          title: "Admin sign-in",
          items: [
            { label: "Sign-in method", value: adminMode === "password" ? "Password + authenticator code" : adminMode === "access" ? "Cloudflare Access + verified email" : `Unknown (${adminMode}): admin refuses access`, source: "worker", tone: adminMode === "password" || adminMode === "access" ? "ok" : "error" },
            { label: "Session length", value: hours(SESSION_TTL_SECONDS), source: "code", detail: "Signed __Host- cookie; sessions are per address." },
            { label: "Minimum password length", value: `${MIN_PASSWORD_LENGTH} characters`, source: "code" },
            { label: "Failed sign-in limits", value: `${LOGIN_LIMITS.perIp} per address, ${LOGIN_LIMITS.total} in total, per ${LOGIN_LIMITS.windowSeconds / 60} minutes`, source: "code" },
            { label: "Bot protection (Turnstile)", value: set(env.TURNSTILE_SITE_KEY) && set(env.TURNSTILE_SECRET_KEY) ? "Configured" : "Not configured", source: "worker", tone: setTone(set(env.TURNSTILE_SITE_KEY) && set(env.TURNSTILE_SECRET_KEY)) },
          ],
        },
        {
          title: "Rules",
          items: [
            { label: "Sensitive action confirmations", value: "Required", source: "code", detail: "Destructive and financial admin actions ask for confirmation and usually a reason." },
            { label: "Same-origin check on admin changes", value: "Required", source: "code" },
            { label: "Audit logging of admin actions", value: "Always on", source: "code", href: "/admin/audit-logs" },
            { label: "Security notifications", value: "Not available", source: "none", detail: "There is no security alert delivery yet." },
          ],
        },
      ],
    },
    {
      id: "administrators",
      title: "Administrators & permissions",
      summary: "Who can use the admin. There is one admin level for now (C-67); roles and invitations aren't built.",
      groups: [
        {
          items: [
            {
              label: "Administrators",
              value: adminMode === "password" ? "One administrator (password sign-in)" : adminEmails.length ? `${adminEmails.length} allowed email${adminEmails.length === 1 ? "" : "s"}` : "None allowed",
              detail: adminMode === "access" && adminEmails.length ? adminEmails.join(", ") : undefined,
              source: "worker",
            },
            { label: "Roles", value: "One admin level", source: "code", detail: "Every administrator can use every admin page (C-67)." },
            { label: "Last activity per administrator", value: "In the audit log", source: "page", href: "/admin/audit-logs" },
            { label: "Admin invitations", value: "Not available", source: "none" },
            { label: "Permission history", value: "Not available", source: "none", detail: "Admins are added in Cloudflare (Access or Worker secrets), outside the app." },
          ],
        },
      ],
    },
    {
      id: "notifications",
      title: "Notifications",
      summary: "What the admin notification bell shows. Preferences and email alerts for admins don't exist yet.",
      groups: [
        {
          items: [
            { label: "Backups", value: "Shown in the bell (failures and stale backups)", source: "code", href: "/admin/backups" },
            { label: "SEO", value: "Shown in the bell (audit findings)", source: "code", href: "/admin/seo" },
            { label: "Billing, credits, imports, data quality, workspace activity", value: "On the dashboard's Needs attention list", source: "code", href: "/admin" },
            { label: "Email and in-app preferences", value: "Not available", source: "none", detail: "There's no admin notification delivery system to configure yet." },
          ],
        },
      ],
    },
    {
      id: "email",
      title: "Email configuration",
      summary: "How UAEGTM sends email. Templates, previews and test sends are in System emails.",
      groups: [
        {
          items: [
            { label: "Provider", value: "Resend", source: "code" },
            { label: "Connection", value: set(env.RESEND_API_KEY) ? "API key set" : "API key not set", source: "worker", tone: setTone(set(env.RESEND_API_KEY)) },
            { label: "Sender", value: EMAIL_FROM, source: "code", detail: "Never the root domain (DMARC p=reject)." },
            { label: "Reply-to", value: contact, source: "page", href: "/admin/settings/platform" },
            { label: "Sending in this environment", value: prod ? "Emails are sent" : "Not sent outside production (kept in the log)", source: "code" },
            { label: "Failed sends, last 7 days", value: String(failures?.n ?? 0), source: "page", href: "/admin/system-emails", tone: (failures?.n ?? 0) > 0 ? "warn" : "ok" },
            { label: "Templates, previews and test emails", value: "System emails", source: "page", href: "/admin/system-emails" },
          ],
        },
      ],
    },
    {
      id: "billing",
      title: "Billing defaults",
      summary: "Payment provider, checkout, trial and credit rules. Prices and packs are versioned on the credits pages.",
      groups: [
        {
          title: "Payments",
          items: [
            { label: "Billing", value: billing.enabled ? "On" : "Off", source: "page", href: "/admin/billing" },
            { label: "Provider for new purchases", value: PROVIDER_NAMES[billing.defaultProvider], source: "page", href: "/admin/billing" },
            { label: "Stripe keys", value: stripeSecret && stripeWebhook ? "Secret key and webhook secret set" : stripeSecret ? "Secret key set, webhook secret missing" : "Not set", source: "page", href: "/admin/billing", tone: stripeSecret && stripeWebhook ? "ok" : "neutral" },
            { label: "Live payments", value: BILLING_LIVE_APPROVED ? "Approved" : "Test mode only", source: "code" },
            { label: "Currency", value: "AED (stored in minor units)", source: "code" },
          ],
        },
        {
          title: "Credits",
          items: [
            { label: "Email reveal cost", value: price(emailPrice), source: "page", href: "/admin/credits/pricing" },
            { label: "Phone reveal cost", value: price(phonePrice), source: "page", href: "/admin/credits/pricing" },
            { label: "Credit packs", value: "Credit packs", source: "page", href: "/admin/credits/packs" },
            { label: "Purchased credits expire", value: expiryWords(policies.sources.purchase.expiry), source: "page", href: "/admin/credits/rules" },
            { label: "Free trial", value: trial.enabled ? `On: ${trial.credits} credits for ${trial.expiryDays} days` : "Off", source: "page", href: "/admin/credits/trials" },
          ],
        },
      ],
    },
    {
      id: "data",
      title: "Data & retention",
      summary: "Backups, how long things are kept, and what can be published.",
      groups: [
        {
          title: "Backups",
          items: [
            { label: "Scheduled backups", value: backups.enabled ? `${backups.frequency === "daily" ? "Daily" : "Monthly"} at 02:00 UAE` : "Off", source: "page", href: "/admin/backups", tone: backups.enabled ? "ok" : "warn" },
            { label: "Backup retention", value: `${backups.retentionDays} days (2 newest always kept)`, source: "page", href: "/admin/backups" },
            { label: "Cloudflare API token for backups", value: set(env.CF_API_TOKEN) ? "Set" : "Not set", source: "worker", tone: setTone(set(env.CF_API_TOKEN)) },
          ],
        },
        {
          title: "Retention",
          items: [
            { label: "Export re-downloads", value: `${access.redownloadDays} days, then record ids are deleted`, source: "page", href: "/admin/data-access" },
            { label: "Export files", value: "Never stored", source: "code", detail: "Exports stream to the browser; only audit metadata is kept (C-56)." },
            { label: "Raw import files", value: "Kept in private storage so imports can be repeated", source: "code" },
            { label: "Audit log", value: "Kept, append-only", source: "code" },
            { label: "Record retention and deletion periods", value: "Not available", source: "none", detail: "No retention rule per source exists yet (audit §9)." },
          ],
        },
        {
          title: "Publication",
          items: [
            { label: "Publishing rule", value: "Only sources with approved usage and publishing allowed", source: "page", href: "/admin/data-sources" },
            { label: "Suppression", value: "Checked on every import, search, reveal and export", source: "code" },
          ],
        },
      ],
    },
    {
      id: "integrations",
      title: "Integrations & API",
      summary: "Connected services in this environment. Keys are never shown.",
      groups: [
        {
          items: [
            {
              label: "Cloudflare",
              value: [env.DB && "core DB", env.B2B_DB && "B2B DB", env.LOCAL_DB && "local DB", env.IDENTITY_DB && "identity DB", env.KV && "KV", env.FILES && "R2", env.JOBS && "Queue"].filter(Boolean).join(", ") || "No bindings",
              detail: env.IDENTITY_DB ? undefined : "No identity database in this environment: real records can't be normalised here.",
              source: "worker",
              href: "/admin/system-health",
              tone: env.IDENTITY_DB ? "ok" : "warn",
            },
            { label: "Resend (email)", value: set(env.RESEND_API_KEY) ? "Configured" : "Not configured", source: "worker", href: "/admin/settings/email", tone: setTone(set(env.RESEND_API_KEY)) },
            { label: "Stripe (payments)", value: stripeSecret ? (stripe.lastCheck ? `Key set; last check ${stripe.lastCheck.ok ? "passed" : "failed"}` : "Key set, not checked") : "Not configured", source: "page", href: "/admin/billing", tone: stripeSecret ? (stripe.lastCheck?.ok === false ? "error" : "ok") : "neutral" },
            { label: "Google Sheets", value: credentialsConfigured(env) ? (sheets.enabled ? "Configured, on" : "Configured, off") : "Not configured", source: "page", href: "/admin/google-sheets" },
            { label: "AI provider (Habibi)", value: ai.active ? "Active provider set" : "No active provider", source: "page", href: "/admin/ai-integrations" },
            { label: "MCP", value: mcp.enabled ? "On" : "Off", source: "page", href: "/admin/mcp" },
            { label: "Encryption key for stored keys", value: set(env.AI_CONFIG_KEY_1) ? "Set" : "Not set", source: "worker", tone: setTone(set(env.AI_CONFIG_KEY_1)) },
            { label: "Suppression hashing key", value: set(env.PRIVACY_HASH_KEY_1) ? "Set" : "Not set", source: "worker", tone: set(env.PRIVACY_HASH_KEY_1) ? "ok" : "error" },
          ],
        },
      ],
    },
    {
      id: "localization",
      title: "Localization",
      summary: "Defaults for the whole platform. Customers choose their own time zone and formats in their app settings.",
      groups: [
        {
          items: [
            { label: "Time zone", value: "Asia/Dubai (UTC+4, no daylight saving)", source: "code" },
            { label: "Currency", value: "AED", source: "code" },
            { label: "Week", value: "Monday to Friday", source: "code" },
            { label: "Date and time format", value: "Day month year, 24-hour, in admin", source: "code", detail: "Customers can change their own in App → Settings → Preferences." },
            { label: "Language", value: "English", source: "code" },
            { label: "Arabic and right-to-left layout", value: "Not available", source: "none", detail: "Arabic names are stored and matched; the interface isn't translated or tested right-to-left." },
          ],
        },
      ],
    },
    {
      id: "seo",
      title: "SEO & website defaults",
      summary: "What the website sends when a page has no override. Page-by-page SEO lives in Marketing → SEO, the one place it's edited.",
      groups: [
        {
          items: [
            { label: "Default page title", value: SITE_DEFAULTS.title, source: "code" },
            { label: "Default meta description", value: SITE_DEFAULTS.description, source: "code" },
            { label: "Social sharing image", value: SITE_DEFAULTS.ogImage, source: "code" },
            { label: "Canonical address", value: SITE_DEFAULTS.origin, source: "code" },
            { label: "Search engines", value: seo.blockAll ? "Whole site blocked" : "Allowed (with fixed private paths blocked)", source: "page", href: "/admin/seo/sitemap", tone: seo.blockAll ? "warn" : "ok" },
            { label: "Legal pages", value: LEGAL_REVIEWED ? "Indexed" : "Hidden from search (noindex) until reviewed", source: "code" },
            { label: "Sitemap and robots.txt", value: "Sitemap & robots", source: "page", href: "/admin/seo/sitemap" },
            { label: "Organisation information", value: "Not set", source: "none", detail: "No registered company details to publish yet." },
          ],
        },
      ],
    },
    {
      id: "maintenance",
      title: "System maintenance",
      summary: "Health, queues and scheduled work. Each operation runs from its own page with its own checks.",
      groups: [
        {
          items: [
            { label: "Maintenance mode", value: onOff(launch.maintenance), source: "page", href: "/admin/launch-controls" },
            { label: "System health", value: "Run checks", source: "page", href: "/admin/system-health" },
            { label: "Queue and background jobs", value: "Background jobs", source: "page", href: "/admin/jobs" },
            { label: "Backup status", value: "Backups", source: "page", href: "/admin/backups" },
            { label: "Scheduled operations", value: "Nightly at 02:00 UAE (backups, maintenance) and every 15 minutes (credit sweep, suppression replay)", source: "code" },
            { label: "Cache management", value: "Not available", source: "none", detail: "There is no cache to clear from the admin." },
          ],
        },
      ],
    },
  ];

  const warnings: Center["warnings"] = [];
  if (!set(env.PRIVACY_HASH_KEY_1)) warnings.push({ text: "The suppression hashing key isn't set: privacy checks fail closed.", href: "/admin/system-health" });
  if (!set(env.RESEND_API_KEY)) warnings.push({ text: "Resend isn't configured: system emails can't be sent.", href: "/admin/settings/email" });
  if (launch.maintenance) warnings.push({ text: "Maintenance mode is on: customers see a maintenance message.", href: "/admin/launch-controls" });
  if (!backups.enabled) warnings.push({ text: "Scheduled backups are off.", href: "/admin/backups" });
  if (seo.blockAll) warnings.push({ text: "Search engines are blocked from the whole site.", href: "/admin/seo/sitemap" });

  return { appEnv, sections, lastChange: last ? { at: last.at, by: last.by } : null, warnings };
}

export async function settingsHistory(core: Db, limit = 12) {
  const marks = SETTINGS_ACTIONS.map(() => "?").join(", ");
  const { results } = await core
    .prepare(`SELECT id, at, actor, action, target_id FROM admin_audit_log WHERE action IN (${marks}) ORDER BY id DESC LIMIT ?`)
    .bind(...SETTINGS_ACTIONS, limit)
    .all<{ id: number; at: string; actor: string; action: string; target_id: string | null }>();
  return results;
}

/** Counts by where settings live, for the overview. */
export function sourceCounts(sections: SettingSection[]) {
  const c: Record<Source, number> = { here: 0, page: 0, worker: 0, code: 0, none: 0 };
  for (const s of sections) for (const g of s.groups) for (const i of g.items) c[i.source]++;
  return c;
}
