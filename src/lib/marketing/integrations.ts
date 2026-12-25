/**
 * Integrations and MCP pages (founder brief 2026-12-25, rebuilt C-134). Every status comes from the code and the
 * decision register, and must change when they do:
 * - CSV export: built into UAEGTM (C-56), not a third-party integration.
 * - Slack: workspace alerts through an incoming webhook the owner adds (C-81). Available.
 * - Google Sheets (C-91) and the MCP server for Claude and ChatGPT (C-90): approved for production (C-134), tested
 *   on staging, each behind its own admin switch that stays off until launch (customer sign-in is closed too).
 *   Shown as "At launch", never "Available", until the switch is on and customers can sign in.
 * No third-party logos (names only), no connect buttons, no published MCP address until the switch is on.
 */
export type Status = "available" | "built_in" | "at_launch" | "planned";
export const STATUS_LABEL: Record<Status, string> = { available: "Available", built_in: "Built in", at_launch: "At launch", planned: "Planned" };

export type Integration = { key: string; name: string; maker: string; kind: string; status: Status; line: string; href?: string };

export const INTEGRATIONS: Integration[] = [
  { key: "sheets", name: "Google Sheets", maker: "Google", kind: "Export destination", status: "at_launch", line: "Send an export straight into your Drive.", href: "#google-sheets" },
  { key: "claude", name: "Claude", maker: "Anthropic", kind: "AI assistant", status: "at_launch", line: "Search UAEGTM from a Claude chat.", href: "/integrations/mcp" },
  { key: "chatgpt", name: "ChatGPT", maker: "OpenAI", kind: "AI assistant", status: "at_launch", line: "Search UAEGTM from a ChatGPT chat.", href: "/integrations/mcp" },
  { key: "slack", name: "Slack", maker: "Slack", kind: "Team alerts", status: "available", line: "Workspace alerts in a Slack channel.", href: "#slack" },
  { key: "csv", name: "CSV export", maker: "UAEGTM", kind: "Built in", status: "built_in", line: "Download any export as a file." },
];

/** What the Slack webhook actually posts (src/lib/notifications). */
export const SLACK_ALERTS: [string, string][] = [
  ["Low balance", "Your workspace has 180 credits left."],
  ["Team", "Sara joined the workspace as a member."],
  ["Spending", "This month's workspace limit is 80% used."],
];

export const INTEGRATION_FAQS = [
  { q: "Which integrations can I use today?", a: "CSV export and Slack alerts. Google Sheets and the Claude and ChatGPT connections are approved and tested, and open with customer accounts at launch." },
  { q: "Do integrations cost extra?", a: "No. Connecting is free. Credits pay only for what they always pay for: revealing contacts and exporting them, with the cost shown first." },
  { q: "What does a connected tool receive?", a: "Only what you send. An export goes where you choose, Slack gets short alerts with no contact details, and an assistant sees only what your role allows." },
  { q: "Can I disconnect?", a: "Any time. Owners remove the Slack webhook in Settings, members disconnect their own Google account, and assistant connections can be revoked by the member or the owner." },
  { q: "Can I request an integration?", a: "Yes. Email us the tool and what you'd use it for. We list an integration only once it's built." },
];

/** The MCP tools as implemented (src/lib/mcp/tools.ts), by the permission they need. */
export const MCP_TOOLS: { scope: string; label: string; on: "locked" | "on" | "off"; tools: string[]; line: string }[] = [
  { scope: "uaegtm.read", label: "Search and read", on: "locked", tools: ["search_people", "search_companies", "search_local_businesses", "get_person_profile", "get_company_profile", "get_local_business_profile", "list_saved_lists", "get_list_records", "analyze_list", "get_credit_balance", "get_credit_usage"], line: "Searches, profiles, lists and credit figures. Never contact values." },
  { scope: "uaegtm.lists", label: "Build lists", on: "on", tools: ["create_list", "add_records_to_list"], line: "Create lists and add records." },
  { scope: "uaegtm.reveal", label: "Reveal contacts", on: "off", tools: ["reveal_person_email", "reveal_person_phone"], line: "Free quote first, charge only after you confirm." },
  { scope: "uaegtm.export", label: "Export", on: "off", tools: ["prepare_export"], line: "The file stays in UAEGTM; the assistant gets a link." },
];

export const MCP_STEPS: [string, string][] = [
  ["Add UAEGTM", "As a connector in Claude or a custom server in ChatGPT."],
  ["Sign in", "With your UAEGTM account, over OAuth."],
  ["Pick a workspace", "The assistant works inside that one only."],
  ["Choose permissions", "Reveals and exports start switched off."],
];

export const MCP_PROMPTS: { title: string; prompt: string }[] = [
  { title: "Find an audience", prompt: "Find restaurants in Dubai that could use my POS software." },
  { title: "Spot a gap", prompt: "Clinics in Abu Dhabi with Instagram listed and no website." },
  { title: "Size a market", prompt: "How many logistics companies are in Sharjah, by size?" },
  { title: "Build a list", prompt: "Save the first 20 results to a list called Q1 Dubai F&B." },
];

export const MCP_FAQS = [
  { q: "What is MCP?", a: "Model Context Protocol is an open standard that lets AI assistants use outside tools after you sign in and agree to what they may do." },
  { q: "Which assistants work with UAEGTM?", a: "Claude and ChatGPT. Both were connected and tested end to end, and open with customer accounts at launch." },
  { q: "What can the assistant see?", a: "Only the workspace you choose and what your role there can see. Contact values aren't sent to the assistant, and exports stay in UAEGTM." },
  { q: "Can it spend my credits?", a: "Only with reveal or export switched on, and only after you confirm the exact cost in the chat. Both are off by default." },
  { q: "How do I disconnect?", a: "Revoke the connection in UAEGTM. The assistant's next request is refused. Owners can revoke members' connections too." },
  { q: "Does MCP cost extra?", a: "No. Connecting is free; reveals and exports use credits exactly as in the app." },
];
