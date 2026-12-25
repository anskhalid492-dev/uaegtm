/**
 * System email registry (C-140). Every email UAEGTM sends is defined here: its trigger, recipients, whether it
 * can be switched off, the variables it may use and its default content. Admins can override the content in
 * Admin → Communications → System Emails (store.ts); the design, the variables and the rules stay in code.
 *
 * Content syntax (render.ts): paragraphs separated by a blank line, **bold**, and {{variable}}. Everything is
 * escaped; no HTML. CTA links are either an app path ("/app/credits") or one of the template's URL variables.
 * Inventory with planned and unsupported emails: docs/email/inventory.md.
 */

export type Category = "account" | "workspace" | "credits" | "billing" | "exports" | "ai" | "security" | "support";
export const CATEGORIES: { id: Category; label: string }[] = [
  { id: "account", label: "Account & Authentication" },
  { id: "workspace", label: "Workspace & Team" },
  { id: "credits", label: "Credits & Usage" },
  { id: "billing", label: "Billing & Payments" },
  { id: "exports", label: "Search & Exports" },
  { id: "ai", label: "AI & Research" },
  { id: "security", label: "Security" },
  { id: "support", label: "Support & Privacy" },
];

export type Variable = { key: string; label: string; required: boolean; sample: string; url?: true };
export type Content = { subject: string; preheader: string; heading: string; body: string; ctaLabel: string; ctaTarget: string; footer: string };
export type Template = {
  id: string;
  name: string;
  category: Category;
  /** The backend event that sends it. */
  trigger: string;
  recipient: string;
  /** Mandatory emails can't be switched off (sign-in, security, account status, payments). */
  mandatory: boolean;
  /** Which workspace preference controls it, for optional emails. */
  preference?: "notify_low_credits" | "notify_team" | "notify_purchases" | "notify_spending";
  variables: Variable[];
  /** Summary rows shown in a box: [label, template text]. Rows whose value comes out empty are left out. */
  details?: [string, string][];
  /** A security notice under the button. */
  notice?: string;
  defaults: Content;
};

const v = (key: string, label: string, sample: string, required = true, url?: true): Variable => ({ key, label, required, sample, ...(url ? { url } : {}) });
const WS = v("workspace_name", "Workspace name", "Falcon Growth Partners");
const FOOT_ACCOUNT = "You received this email because of activity on your UAEGTM account.";
const FOOT_WORKSPACE = "You received this email because you're an owner or admin of {{workspace_name}}.";
const FOOT_OPTIONAL = "You can choose which workspace emails you get in Settings → Notifications.";

export const TEMPLATES: Template[] = [
  // ---------------------------------------------------------------- account & authentication
  {
    id: "auth.magic_link", name: "Sign-in link", category: "account", trigger: "Better Auth sendMagicLink (sign in or sign up)", recipient: "The person signing in", mandatory: true,
    variables: [v("login_url", "Sign-in link", "https://app.uaegtm.com/api/auth/magic-link/verify?token=…", true, true), v("expires_minutes", "Minutes until the link expires", "15")],
    notice: "Didn't ask to sign in? Ignore this email. Nobody can sign in without this link, and it stops working after one use.",
    defaults: {
      subject: "Your UAEGTM sign-in link",
      preheader: "Use it within {{expires_minutes}} minutes. It works once.",
      heading: "Sign in to UAEGTM",
      body: "Use the button below to sign in. The link works once and expires in **{{expires_minutes}} minutes**.\n\nIf you're creating a new account, signing in with this link also confirms your email address.",
      ctaLabel: "Sign in to UAEGTM", ctaTarget: "{{login_url}}",
      footer: FOOT_ACCOUNT,
    },
  },
  {
    id: "auth.beta_invitation", name: "Private beta invitation", category: "account", trigger: "Admin invites a person to UAEGTM (no workspace)", recipient: "The invited person", mandatory: true,
    variables: [v("invitation_url", "Invitation link", "https://app.uaegtm.com/invite/…", true, true), v("expires_days", "Days until the invitation expires", "7")],
    defaults: {
      subject: "You're invited to UAEGTM",
      preheader: "Sales and market intelligence for the UAE. Your invitation expires in {{expires_days}} days.",
      heading: "You're invited to UAEGTM",
      body: "You've been invited to try UAEGTM during our private beta: search UAE companies, decision-makers and local businesses, and build lists for your market.\n\nSign in with this email address to accept. The invitation works once and expires in **{{expires_days}} days**.",
      ctaLabel: "Accept invitation", ctaTarget: "{{invitation_url}}",
      footer: "Not expecting this? Ignore this email. Nothing happens unless you accept.",
    },
  },
  // ---------------------------------------------------------------- workspace & team
  {
    id: "workspace.invitation", name: "Workspace invitation", category: "workspace", trigger: "An owner or admin invites someone to a workspace", recipient: "The invited person", mandatory: true,
    variables: [v("inviter_name", "Who invited them", "Layla Haddad"), WS, v("member_role", "Role", "Member"), v("invitation_url", "Invitation link", "https://app.uaegtm.com/invite/…", true, true), v("expires_days", "Days until it expires", "7")],
    details: [["Workspace", "{{workspace_name}}"], ["Invited by", "{{inviter_name}}"], ["Your role", "{{member_role}}"], ["Expires", "In {{expires_days}} days"]],
    defaults: {
      subject: "{{inviter_name}} invited you to {{workspace_name}} on UAEGTM",
      preheader: "Join your team's workspace. The invitation expires in {{expires_days}} days.",
      heading: "Join your team on UAEGTM",
      body: "**{{inviter_name}}** has invited you to join **{{workspace_name}}** on UAEGTM with the **{{member_role}}** role.\n\nAccept the invitation to work from your team's lists, searches and credits. Sign in with this email address; the invitation works once.",
      ctaLabel: "Accept invitation", ctaTarget: "{{invitation_url}}",
      footer: "Not expecting this? Ignore this email. Nothing happens unless you accept.",
    },
  },
  {
    id: "workspace.team_change", name: "Team change", category: "workspace", trigger: "Workspace event: invitation accepted, member left or removed, role changed, ownership transferred", recipient: "Owners and admins (not the person who made the change)", mandatory: false, preference: "notify_team",
    variables: [WS, v("change", "What changed", "Omar Farouk joined the workspace.")],
    defaults: {
      subject: "{{workspace_name}}: team change",
      preheader: "{{change}}",
      heading: "Your team changed",
      body: "{{change}}\n\nYou can see everyone in the workspace, and what each person can do, on the Team page.",
      ctaLabel: "View team", ctaTarget: "/app/settings/team",
      footer: `${FOOT_WORKSPACE} ${FOOT_OPTIONAL}`,
    },
  },
  {
    id: "workspace.restricted", name: "Workspace restricted", category: "workspace", trigger: "Workspace event workspace.restricted (admin action)", recipient: "Workspace owners", mandatory: true,
    variables: [WS],
    defaults: {
      subject: "{{workspace_name}} has been restricted",
      preheader: "Reveals, exports, purchases and invitations are paused.",
      heading: "Your workspace has been restricted",
      body: "We've placed a restriction on **{{workspace_name}}**. While it's in place, members can still sign in and see their lists, but reveals, exports, credit purchases and new invitations are paused.\n\nIf you think this is a mistake, or want to resolve it, reply to this email and our team will help.",
      ctaLabel: "Contact support", ctaTarget: "/app/support",
      footer: FOOT_WORKSPACE,
    },
  },
  {
    id: "workspace.restriction_lifted", name: "Workspace restriction lifted", category: "workspace", trigger: "Workspace event workspace.restriction_lifted (admin action)", recipient: "Workspace owners", mandatory: true,
    variables: [WS],
    defaults: {
      subject: "{{workspace_name}}: restriction lifted",
      preheader: "Reveals, exports, purchases and invitations are available again.",
      heading: "Your workspace is fully available again",
      body: "The restriction on **{{workspace_name}}** has been lifted. Reveals, exports, credit purchases and invitations work as usual.",
      ctaLabel: "Open UAEGTM", ctaTarget: "/app",
      footer: FOOT_WORKSPACE,
    },
  },
  {
    id: "workspace.suspended", name: "Workspace suspended", category: "workspace", trigger: "Workspace event workspace.suspended (admin action)", recipient: "Workspace owners", mandatory: true,
    variables: [WS],
    defaults: {
      subject: "{{workspace_name}} has been suspended",
      preheader: "Members can't use the workspace until it's reactivated.",
      heading: "Your workspace has been suspended",
      body: "**{{workspace_name}}** has been suspended, so its members can't use it for now. Your lists and credits are kept.\n\nReply to this email if you'd like to talk to our team about it.",
      ctaLabel: "Contact us", ctaTarget: "/app/support",
      footer: FOOT_WORKSPACE,
    },
  },
  {
    id: "workspace.reactivated", name: "Workspace reactivated", category: "workspace", trigger: "Workspace event workspace.reactivated (admin action)", recipient: "Workspace owners", mandatory: true,
    variables: [WS],
    defaults: {
      subject: "{{workspace_name}} is active again",
      preheader: "Your team can use the workspace again.",
      heading: "Your workspace is active again",
      body: "**{{workspace_name}}** has been reactivated. Members can sign in and work as before, with their lists and credits where they left them.",
      ctaLabel: "Open UAEGTM", ctaTarget: "/app",
      footer: FOOT_WORKSPACE,
    },
  },
  {
    id: "workspace.spending_limit", name: "Workspace spending limit", category: "workspace", trigger: "Notifications job: the workspace reached 80% or 100% of its monthly spending limit", recipient: "Owners and admins", mandatory: false, preference: "notify_spending",
    variables: [WS, v("percent", "Level reached", "80"), v("used", "Credits used this month", "8,000"), v("limit", "Monthly limit", "10,000"), v("paused_line", "What happens at 100%", "", false)],
    details: [["Used this month", "{{used}} credits"], ["Monthly limit", "{{limit}} credits"], ["Reached", "{{percent}}%"]],
    defaults: {
      subject: "{{workspace_name}}: {{percent}}% of the monthly spending limit",
      preheader: "{{used}} of {{limit}} credits used this month.",
      heading: "You've used {{percent}}% of this month's limit",
      body: "**{{workspace_name}}** has used {{used}} of its {{limit}}-credit monthly spending limit.\n\n{{paused_line}}",
      ctaLabel: "Review spending limits", ctaTarget: "/app/settings/spending",
      footer: `${FOOT_WORKSPACE} ${FOOT_OPTIONAL}`,
    },
  },
  {
    id: "workspace.member_limit", name: "Member spending limit", category: "workspace", trigger: "Notifications job: a member reached 80% or 100% of their monthly allowance", recipient: "Owners, admins and the member", mandatory: false, preference: "notify_spending",
    variables: [WS, v("member_name", "Member", "Omar Farouk"), v("percent", "Level reached", "100"), v("used", "Credits used", "2,000"), v("limit", "Monthly allowance", "2,000")],
    details: [["Member", "{{member_name}}"], ["Used this month", "{{used}} credits"], ["Monthly allowance", "{{limit}} credits"]],
    defaults: {
      subject: "{{workspace_name}}: {{member_name}} at {{percent}}% of their monthly allowance",
      preheader: "{{used}} of {{limit}} credits used this month.",
      heading: "A monthly allowance is {{percent}}% used",
      body: "**{{member_name}}** has used {{used}} of their {{limit}}-credit monthly allowance in **{{workspace_name}}**. At 100%, their reveals and exports pause until the allowance is raised or the month ends.",
      ctaLabel: "Review allowances", ctaTarget: "/app/settings/spending",
      footer: `You received this email because of spending limits in {{workspace_name}}. ${FOOT_OPTIONAL}`,
    },
  },
  // ---------------------------------------------------------------- credits & usage
  {
    id: "credits.low_balance", name: "Credit balance running low", category: "credits", trigger: "Notifications job: available credits below the workspace's alert threshold (once per UAE day)", recipient: "Owners and admins", mandatory: false, preference: "notify_low_credits",
    variables: [WS, v("available", "Available credits", "18"), v("threshold", "Alert threshold", "20")],
    details: [["Available now", "{{available}} credits"], ["Your alert level", "{{threshold}} credits"]],
    defaults: {
      subject: "{{workspace_name}}: {{available}} credits left",
      preheader: "Your balance is below the alert level you set.",
      heading: "Your credit balance is running low",
      body: "**{{workspace_name}}** has {{available}} credits available, below the {{threshold}}-credit alert set for the workspace. Searching and previewing stay free; reveals and exports need credits.",
      ctaLabel: "View credits", ctaTarget: "/app/credits",
      footer: `${FOOT_WORKSPACE} ${FOOT_OPTIONAL}`,
    },
  },
  {
    id: "credits.purchased", name: "Credits purchased", category: "credits", trigger: "Notifications job: a billing order became paid (after the payment provider confirmed it)", recipient: "Owners and admins", mandatory: false, preference: "notify_purchases",
    variables: [WS, v("package_name", "Package", "Growth"), v("credits_added", "Credits added", "10,000"), v("amount", "Amount paid", "AED 249.00"), v("payment_date", "Payment date", "25 December 2026"), v("expiry_date", "Credits valid until", "25 December 2027", false), v("transaction_id", "Order reference", "ord_7Q2K9X")],
    details: [["Package", "{{package_name}}"], ["Credits added", "{{credits_added}}"], ["Amount paid", "{{amount}}"], ["Paid on", "{{payment_date}}"], ["Valid until", "{{expiry_date}}"], ["Order reference", "{{transaction_id}}"]],
    defaults: {
      subject: "Your UAEGTM credits are ready",
      preheader: "{{credits_added}} credits were added to {{workspace_name}}.",
      heading: "Your credits have been added",
      body: "Your **{{package_name}}** purchase is complete, and the credits are already in **{{workspace_name}}**, ready for reveals and exports.",
      ctaLabel: "View credits", ctaTarget: "/app/credits",
      footer: `${FOOT_WORKSPACE} ${FOOT_OPTIONAL}`,
    },
  },
  {
    id: "credits.expiring_soon", name: "Credits expiring soon", category: "credits", trigger: "Notifications job: a credit lot with credits left expires within 7 days (once per lot)", recipient: "Owners and admins", mandatory: false, preference: "notify_low_credits",
    variables: [WS, v("credits", "Credits expiring", "1,250"), v("expiry_date", "Expiry date", "1 January 2027")],
    details: [["Credits expiring", "{{credits}}"], ["Expiry date", "{{expiry_date}}"]],
    defaults: {
      subject: "{{workspace_name}}: {{credits}} credits expire on {{expiry_date}}",
      preheader: "Use them before they expire.",
      heading: "Some of your credits expire soon",
      body: "**{{credits}} credits** in **{{workspace_name}}** expire on {{expiry_date}}. Credits that expire can't be used, so this is a good time to run the reveals and exports you've been planning.",
      ctaLabel: "View credits", ctaTarget: "/app/credits",
      footer: `${FOOT_WORKSPACE} ${FOOT_OPTIONAL}`,
    },
  },
  // ---------------------------------------------------------------- billing & payments
  {
    id: "billing.refund_completed", name: "Refund completed", category: "billing", trigger: "Payment provider confirmed a refund (billing_refunds → succeeded)", recipient: "Workspace owners", mandatory: true,
    variables: [WS, v("amount", "Amount refunded", "AED 99.00"), v("transaction_id", "Order reference", "ord_7Q2K9X")],
    details: [["Refunded", "{{amount}}"], ["Order reference", "{{transaction_id}}"]],
    defaults: {
      subject: "Your UAEGTM refund has been issued",
      preheader: "{{amount}} is on its way back to your payment method.",
      heading: "Your refund has been issued",
      body: "We've refunded **{{amount}}** for a purchase in **{{workspace_name}}** to the original payment method. How long it takes to appear depends on your bank or card provider.\n\nCredits from a refunded purchase are reviewed by our team; any change shows in the workspace's credit history.",
      ctaLabel: "View billing", ctaTarget: "/app/settings/billing",
      footer: FOOT_WORKSPACE,
    },
  },
  {
    id: "billing.dispute_opened", name: "Payment dispute opened", category: "billing", trigger: "Payment provider reported a dispute (billing_disputes → open); spending is blocked", recipient: "Workspace owners", mandatory: true,
    variables: [WS, v("amount", "Disputed amount", "AED 249.00"), v("transaction_id", "Order reference", "ord_7Q2K9X")],
    details: [["Disputed amount", "{{amount}}"], ["Order reference", "{{transaction_id}}"]],
    defaults: {
      subject: "A payment for {{workspace_name}} has been disputed",
      preheader: "Spending is paused while the dispute is open.",
      heading: "A payment has been disputed",
      body: "A payment of **{{amount}}** for **{{workspace_name}}** has been disputed with the bank or card provider. While the dispute is open, credits in the workspace can't be spent; nothing has been removed.\n\nIf you didn't mean to dispute this payment, reply to this email and we'll help you resolve it.",
      ctaLabel: "Contact support", ctaTarget: "/app/support",
      footer: FOOT_WORKSPACE,
    },
  },
  // ---------------------------------------------------------------- support & privacy
  {
    id: "support.request_received", name: "New support request (team)", category: "support", trigger: "A customer opens a support request", recipient: "UAEGTM support (contact address)", mandatory: true,
    variables: [WS, v("ticket_number", "Request number", "1042"), v("ticket_subject", "Request subject", "Export not downloading"), v("ticket_url", "Admin link", "https://admin.uaegtm.com/admin/support/…", true, true)],
    defaults: {
      subject: "New support request #{{ticket_number}}",
      preheader: "{{workspace_name}}: {{ticket_subject}}",
      heading: "New support request #{{ticket_number}}",
      body: "**{{workspace_name}}** opened a support request: \"{{ticket_subject}}\".\n\nOpen it in Admin → Support to reply.",
      ctaLabel: "Open the request", ctaTarget: "{{ticket_url}}",
      footer: "Sent to the UAEGTM support address.",
    },
  },
  {
    id: "support.customer_replied", name: "Customer replied (team)", category: "support", trigger: "A customer replies to a support request", recipient: "UAEGTM support (contact address)", mandatory: true,
    variables: [v("ticket_number", "Request number", "1042"), v("ticket_subject", "Request subject", "Export not downloading"), v("ticket_url", "Admin link", "https://admin.uaegtm.com/admin/support/…", true, true)],
    defaults: {
      subject: "New reply on support request #{{ticket_number}}",
      preheader: "The customer replied to \"{{ticket_subject}}\".",
      heading: "New reply on #{{ticket_number}}",
      body: "The customer replied to \"{{ticket_subject}}\".\n\nOpen it in Admin → Support to reply.",
      ctaLabel: "Open the request", ctaTarget: "{{ticket_url}}",
      footer: "Sent to the UAEGTM support address.",
    },
  },
  {
    id: "support.team_replied", name: "Support replied", category: "support", trigger: "UAEGTM support replies to a request", recipient: "The person who opened the request", mandatory: true,
    variables: [v("ticket_number", "Request number", "1042"), v("ticket_subject", "Request subject", "Export not downloading"), v("ticket_url", "Link to the request", "https://app.uaegtm.com/app/support/…", true, true)],
    defaults: {
      subject: "UAEGTM replied to your support request #{{ticket_number}}",
      preheader: "Read the reply about \"{{ticket_subject}}\".",
      heading: "We've replied to your request",
      body: "Our team replied to your support request **#{{ticket_number}}**, \"{{ticket_subject}}\". For your privacy, the reply is in UAEGTM rather than in this email.",
      ctaLabel: "Read the reply", ctaTarget: "{{ticket_url}}",
      footer: "You received this email because you opened a UAEGTM support request.",
    },
  },
  {
    id: "contact.acknowledgement", name: "Contact form received", category: "support", trigger: "The website contact form was accepted and emailed to the team", recipient: "The person who sent the form", mandatory: true,
    variables: [v("first_name", "First name", "Sara"), v("enquiry", "Topic", "Billing and payments")],
    defaults: {
      subject: "We've received your message",
      preheader: "The UAEGTM team will reply to this address.",
      heading: "Thanks, {{first_name}}. We have your message.",
      body: "Your message about **{{enquiry}}** reached the UAEGTM team. We'll reply to this email address, usually within one working day.\n\nIf you need to add something, reply to this email.",
      ctaLabel: "Visit the Help Center", ctaTarget: "/help",
      footer: "You received this email because this address was entered in the contact form on uaegtm.com. If that wasn't you, ignore it.",
    },
  },
  {
    id: "privacy.acknowledgement", name: "Privacy request received", category: "support", trigger: "The data removal form was accepted and emailed to the privacy team", recipient: "The person who sent the request", mandatory: true,
    variables: [v("first_name", "First name", "Omar"), v("request_type", "Request", "Remove my personal information")],
    notice: "We'll never ask for your passport, your Emirates ID or a payment to process a privacy request.",
    defaults: {
      subject: "We've received your privacy request",
      preheader: "Our privacy team will confirm the request with you by email.",
      heading: "We've received your request, {{first_name}}",
      body: "Your request, **{{request_type}}**, reached our privacy team. Before we act on it, we'll reply to this address to confirm the request is yours.\n\nWe aim to complete requests within 30 days of confirming them.",
      ctaLabel: "How removal works", ctaTarget: "/data-removal",
      footer: "You received this email because this address was entered in the data removal form on uaegtm.com. If that wasn't you, reply and let us know.",
    },
  },
];

export const templateFor = (id: string) => TEMPLATES.find((t) => t.id === id);
