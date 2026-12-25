/**
 * Integrations and MCP pages (founder brief 2026-12-25). Every status here comes from the audit of the code and
 * the decision register, and must be updated when one changes:
 * - CSV export: built into UAEGTM (C-56), not a third-party integration.
 * - Slack: workspace notifications through a Slack incoming webhook, set by the owner (C-81). Available.
 * - Google Sheets: export destination (C-91). Built and tested on staging, switched off, not in production.
 * - Claude and ChatGPT: MCP server (C-90), both connected and tested on staging on 2026-12-20; not in production.
 * Nothing is claimed beyond that: no logos are reproduced (names only), no connect buttons for what isn't live,
 * and the production MCP address isn't published because it doesn't exist yet.
 */
export type Status = "available" | "built_in" | "in_development" | "planned";
export const STATUS_LABEL: Record<Status, string> = { available: "Available", built_in: "Built in", in_development: "In development", planned: "Planned" };

export type Integration = { key: string; name: string; maker: string; category: string; status: Status; line: string; detail: string; href?: string };

export const INTEGRATIONS: Integration[] = [
  { key: "csv", name: "CSV export", maker: "UAEGTM", category: "Built-in export", status: "built_in", line: "Download the records you choose as a CSV file.", detail: "Part of UAEGTM itself: quote first, then the file streams to your browser. Re-download the same export free for seven days." },
  { key: "sheets", name: "Google Sheets", maker: "Google", category: "Data and productivity", status: "in_development", line: "Send an export straight into a spreadsheet in your Google Drive.", detail: "Same export, same quote and credits; only the destination changes. Each member connects their own Google account.", href: "#google-sheets" },
  { key: "slack", name: "Slack", maker: "Slack", category: "Team collaboration", status: "available", line: "Post workspace alerts to a Slack channel.", detail: "Low balance, team changes and credit purchases, through an incoming webhook your workspace owner adds in Settings." },
  { key: "claude", name: "Claude", maker: "Anthropic", category: "AI assistants", status: "in_development", line: "Ask Claude to search UAEGTM for you, inside your workspace.", detail: "Connects through UAEGTM's MCP server with OAuth sign-in. Tested on staging.", href: "/integrations/mcp" },
  { key: "chatgpt", name: "ChatGPT", maker: "OpenAI", category: "AI assistants", status: "in_development", line: "Use UAEGTM searches from a ChatGPT conversation.", detail: "Connects as a custom MCP server with OAuth sign-in. Tested on staging.", href: "/integrations/mcp" },
];
export const CATEGORIES = ["Data and productivity", "AI assistants", "Team collaboration", "Built-in export"];

/** The Google Sheets workflow as built (C-91). */
export const SHEETS_STEPS: [string, string][] = [
  ["Search and select", "Pick the companies, people or businesses you want, on one page or every match of your filters."],
  ["Review the export", "Choose the fields. The quote shows the credits before anything is charged; fields you already unlocked are free."],
  ["Choose Google Sheets", "Send it to a new spreadsheet or add it to one you pick. UAEGTM only touches spreadsheets it creates or you choose."],
  ["Delivered to your Drive", "Rows arrive in the background, as plain values. Removed records are left out, checked again before every batch."],
  ["Keep working in Sheets", "Sort, share and annotate in your own spreadsheet. If delivery fails, the same export downloads as CSV free for seven days."],
];

export const INTEGRATION_FAQS = [
  { q: "Which integrations are available?", a: "CSV export is built into UAEGTM and Slack alerts are available today. Google Sheets exports and the Claude and ChatGPT connections are in development: built and tested on our staging service, not yet switched on for customers." },
  { q: "How do I connect Google Sheets?", a: "When it opens, you'll connect your own Google account from Settings → Integrations, then choose Google Sheets as the destination of an export. UAEGTM asks only for access to spreadsheets it creates or you pick, plus your email address." },
  { q: "Does UAEGTM support AI assistants?", a: "Yes, in two ways. Habibi, UAEGTM's own assistant, turns plain-language requests into search filters inside the app. Connections for Claude and ChatGPT through MCP are in development." },
  { q: "Can I disconnect an integration?", a: "Yes. Owners can remove the Slack webhook in Settings. Each member can disconnect their own Google account, and AI assistant connections can be disconnected by the member who made them or by the workspace owner." },
  { q: "Are integrations included in my UAEGTM account?", a: "Yes. Integrations aren't sold separately. Credits are used only for what they always pay for: revealing contact details and exporting them, with the cost shown before you confirm." },
  { q: "Is customer data shared with third-party applications?", a: "Only what you send. An export goes to the destination you choose, Slack receives short alert messages without contact details, and an AI assistant only sees what your role in that workspace allows." },
  { q: "Can I request an integration?", a: "Yes. Tell us which tool and what you'd use it for at the contact address below. We list an integration only when it's built, and mark it in development until it's switched on." },
];

/** The MCP tools as implemented (src/lib/mcp/tools.ts), grouped by the scope they need. */
export const MCP_TOOLS: { scope: string; label: string; tools: string[]; line: string }[] = [
  { scope: "uaegtm.read", label: "Read (always on)", tools: ["search_people", "search_companies", "search_local_businesses", "get_person_profile", "get_company_profile", "get_local_business_profile", "list_saved_lists", "get_list_records", "analyze_list", "get_credit_balance", "get_credit_usage"], line: "Searches, profiles, saved lists and credit figures. Contact values are never included." },
  { scope: "uaegtm.lists", label: "Lists (on by default)", tools: ["create_list", "add_records_to_list"], line: "Create lists and add records to them." },
  { scope: "uaegtm.reveal", label: "Reveal (off by default)", tools: ["reveal_person_email", "reveal_person_phone"], line: "Two steps: a free quote, then a charge only after you confirm the cost in the chat." },
  { scope: "uaegtm.export", label: "Export (off by default)", tools: ["prepare_export"], line: "Prepares an export after you confirm the cost. The file stays in UAEGTM; the assistant gets a link, not the contents." },
];

export const MCP_PROMPTS: { title: string; prompt: string; how: string }[] = [
  { title: "Research business audiences", prompt: "Find restaurant businesses in Dubai that could be relevant to my POS software.", how: "The assistant runs the Local businesses search with the restaurant category and Dubai." },
  { title: "Explore business categories", prompt: "Help me identify UAE business categories that could be relevant to commercial kitchen equipment.", how: "The assistant suggests from its own knowledge, then checks them against UAEGTM's real category names." },
  { title: "Build targeting criteria", prompt: "Create a search for clinics in Abu Dhabi with Instagram listed and no website listed.", how: "Category, emirate, 'has' and 'missing' filters on the Local businesses search." },
  { title: "Understand business records", prompt: "Explain the information available in this business profile.", how: "The profile tool returns the record's fields and what's on file, never the contact values themselves." },
];

export const MCP_FAQS = [
  { q: "What is MCP?", a: "Model Context Protocol is an open standard that lets AI applications connect to outside tools and data in the same way. An assistant that supports it can use a service's tools after you sign in and agree to what it may do." },
  { q: "Does UAEGTM support ChatGPT?", a: "A ChatGPT connection is in development. It was connected and tested on our staging service as a custom MCP server with OAuth sign-in, and isn't switched on for customers yet." },
  { q: "Does UAEGTM support Claude?", a: "A Claude connection is in development. It was connected and tested on our staging service as a custom connector, including confirmed reveals and exports, and isn't switched on for customers yet." },
  { q: "How do I connect an AI assistant?", a: "Once it opens: add UAEGTM's server address in your assistant, sign in to UAEGTM, choose a workspace and tick what the assistant may do. Reveals and exports are off unless you turn them on." },
  { q: "What can an AI assistant access?", a: "Only the workspace you choose, and only what your role there can see: searches, profiles, saved lists and credit figures. Contact values aren't sent to the assistant, and exports stay in UAEGTM." },
  { q: "Is a UAEGTM account required?", a: "Yes. The assistant acts as you, so you sign in with your UAEGTM account and choose one of your workspaces." },
  { q: "Can I disconnect an AI assistant?", a: "Yes, at any time in UAEGTM. Disconnecting takes effect at once; the assistant's next request is refused. Workspace owners can also disconnect other members' connections." },
  { q: "Is MCP included in my UAEGTM plan?", a: "Yes, when it opens. The connection itself costs nothing; reveals and exports use credits exactly as they do in the app, after you confirm the cost." },
  { q: "Can developers build custom integrations?", a: "Any client that supports MCP with OAuth 2.1 and PKCE can connect. There's no public developer guide yet; ask for early access at the contact address and we'll share the details." },
];
