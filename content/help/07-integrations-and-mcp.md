+++
n: 52
title: Understanding UAEGTM Integrations
slug: understanding-uaegtm-integrations
category: integrations-and-mcp
description: Every way UAEGTM connects to your tools, its current status, who sets it up, and what each one can and can't access.
tags: integrations, slack, google sheets, mcp, csv
related: connecting-google-sheets, understanding-the-uaegtm-mcp-integration, managing-and-troubleshooting-integrations
seo: Understanding UAEGTM Integrations and Their Status | UAEGTM
meta: Every UAEGTM integration with its real status: CSV export, Slack alerts, Google Sheets exports and Claude or ChatGPT through MCP, and what each can access.
featured: true
+++
Integrations take UAEGTM's records and alerts to the tools your team already uses. Each one has a real status, and the app only offers what's switched on for your account.

## The integrations

| Integration | What it does | Status | Set up by |
|---|---|---|---|
| CSV export | Download any export as a file | Built in | Anyone who can export |
| Slack | Post workspace alerts to a channel | Available | The workspace owner |
| Google Sheets | Send an export straight to your Google Drive | At launch | Each member, for their own Google account |
| Claude | Search UAEGTM from a Claude chat, through MCP | At launch | Each member |
| ChatGPT | Search UAEGTM from a ChatGPT chat, through MCP | At launch | Each member |

"At launch" means the integration is built and tested, and opens with customer accounts. Until then, **Settings → Integrations** shows it as not available for your account.

## Where to manage them

All integrations live in **Settings → Integrations**:

- **Workspace notifications**: Slack, managed by the owner.
- **Export to Google Sheets**: your own Google connection.
- **AI Assistants (MCP)**: your own assistant connections, with when each was last used.

## What each one can access

| Integration | Can access | Can't access |
|---|---|---|
| Slack | Short alert messages: low balance, team changes, purchases | Records or contact details |
| Google Sheets | Spreadsheets UAEGTM creates or you pick | The rest of your Drive |
| AI assistants | What your role can see in the workspace you choose | Other workspaces; contact values unless UAEGTM allows it |

## CRMs

Exports are plain CSV files, ready to import into HubSpot, Salesforce, Zoho, Pipedrive and most other CRMs. Direct CRM connections aren't available yet.

> [!NOTE] Integrations don't change what things cost. An export to Google Sheets costs exactly what the same CSV export costs, and an assistant's reveal or export asks you to confirm the same credit cost.

## Disconnecting

You can disconnect any integration at any time from Settings → Integrations. Owners can also disconnect other members' assistant connections. See [Managing and Troubleshooting Integrations](/help/articles/managing-and-troubleshooting-integrations).

## Next step

Read about Google Sheets in [Connecting Google Sheets](/help/articles/connecting-google-sheets), or AI assistants in [Understanding the UAEGTM MCP Integration](/help/articles/understanding-the-uaegtm-mcp-integration). The [Integrations page](/integrations) gives an overview too.

+++
n: 53
title: Connecting Google Sheets
slug: connecting-google-sheets
category: integrations-and-mcp
description: How to connect your own Google account for Sheets exports, what UAEGTM can access, and how reconnecting and disconnecting work.
tags: google sheets, google drive, connect, permissions, oauth
related: exporting-business-data-to-google-sheets, understanding-uaegtm-integrations, managing-and-troubleshooting-integrations
seo: Connecting Google Sheets to UAEGTM | UAEGTM
meta: Connect your Google account to UAEGTM for Sheets exports: the permissions it asks for, what UAEGTM can and can't see in your Drive, and how to disconnect.
+++
Google Sheets lets you send a UAEGTM export straight into a spreadsheet in your own Google Drive. Before your first Sheets export, you connect your Google account once.

> [!NOTE] Google Sheets exports open with customer accounts at launch. Until then, Settings → Integrations shows "Google Sheets isn't available for your account right now."

## Connect your Google account

:::steps
1. Open Settings, then Integrations, and find Export to Google Sheets.
2. Choose Connect Google Sheets.
3. Sign in with Google and review the permissions on Google's page.
4. Allow access: you return to UAEGTM, which shows "Google Sheets is connected."
:::

## What UAEGTM asks for

UAEGTM asks Google for the smallest access that works:

| Permission | Why |
|---|---|
| Files UAEGTM creates or you pick | To create a spreadsheet for an export, or add to one you choose |
| Your email address | To show which Google account is connected |

UAEGTM can't see the rest of your Drive, read your other files or send email. All Google calls happen on UAEGTM's servers; your Google sign-in is stored encrypted and is never sent to the browser.

## Your connection is yours

Each member connects their own Google account, in each workspace. A teammate's connection never sends spreadsheets to your Drive, and yours never reaches theirs.

## If Google says permission is missing

If you untick the spreadsheet permission on Google's page, UAEGTM says it needs permission to create and edit the spreadsheets it makes. Choose **Reconnect Google Sheets** and allow it.

## If you cancel

If you close Google's page or choose Cancel, nothing is connected. UAEGTM shows that you cancelled, and you can try again.

## Disconnecting

Choose **Disconnect** under Export to Google Sheets. UAEGTM loses access to your Google account. Spreadsheets already exported stay in your Drive. Exports still being sent to Google Sheets stop; you can download them as CSV from the Exports page.

## Removing access from Google's side

You can also remove UAEGTM's access in your Google account's security settings. UAEGTM then shows **Reconnect needed** the next time it tries to deliver.

## Next step

Send your first export with [Exporting Business Data to Google Sheets](/help/articles/exporting-business-data-to-google-sheets).

+++
n: 54
title: Exporting Business Data to Google Sheets
slug: exporting-business-data-to-google-sheets
category: integrations-and-mcp
description: How to send an export to a new or existing Google spreadsheet, how delivery works, what it costs, and what happens if delivery fails.
tags: google sheets, export, spreadsheet, delivery, csv
related: connecting-google-sheets, how-csv-exports-work, understanding-export-credit-costs
seo: Exporting UAEGTM Business Data to Google Sheets | UAEGTM
meta: Send a UAEGTM export to a new or existing Google spreadsheet: choosing the destination, the credit quote, background delivery and what to do if it fails.
+++
A Google Sheets export is the same export as a CSV download, with a different destination. You choose the same records and fields, see the same quote and pay the same credits. Only where the rows go changes.

## Before you start

- Google Sheets must be available for your account, which happens at launch.
- You need your own Google connection. See [Connecting Google Sheets](/help/articles/connecting-google-sheets).
- You need permission to export in your workspace.

## Send an export

:::steps
1. Choose the records: in People, Companies, Local businesses or a list, select records or use the export options beside the count.
2. Choose Export, then Google Sheets as the destination.
3. Pick the spreadsheet: a new one, or an existing one you choose.
4. For an existing spreadsheet, choose how: add a new sheet, add below its rows, or replace a sheet after you confirm.
5. Pick the fields and review the quote: fields your workspace already unlocked are free.
6. Confirm: UAEGTM checks it can write to the spreadsheet first, then charges and starts the delivery.
:::

## How delivery works

Rows are delivered in the background, in batches, as plain values. Follow progress on the **Exports** page and open the spreadsheet from there. Before each batch, UAEGTM checks again for records removed for privacy and leaves them out.

> [!NOTE] UAEGTM never keeps a copy of the spreadsheet's contents. It writes the rows and keeps only the export's record: which records and fields, the destination and the status.

## What it costs

Exactly what the same CSV export costs: credits for contact fields not yet unlocked in your workspace, shown in the quote before you confirm. Nothing is charged twice. See [Understanding Export Credit Costs](/help/articles/understanding-export-credit-costs).

## If delivery fails

Delivery can stop if your Google connection is removed, the spreadsheet is deleted or Google is unavailable.

- Retry from the **Exports** page.
- Or download the same export as a CSV, free, within 7 days.

Either way, you aren't charged again.

## Formulas are neutralised

Values that could run as spreadsheet formulas are written as plain text, so a cell can't run code when the sheet is opened.

## Sharing the sheet

The spreadsheet lives in your Drive, under your Google account. Share it with Google's own sharing settings. Anyone you share it with sees the values in it, so share contact details only with people who should have them.

## Next step

See every export option in [How CSV Exports Work](/help/articles/how-csv-exports-work).

+++
n: 55
title: Understanding the UAEGTM MCP Integration
slug: understanding-the-uaegtm-mcp-integration
category: integrations-and-mcp
description: What UAEGTM's MCP server lets an AI assistant do, how a connection is scoped to one workspace, and how paid actions are confirmed.
tags: mcp, ai assistant, claude, chatgpt, connection
related: what-is-model-context-protocol-mcp, understanding-mcp-tools-and-permissions, connecting-uaegtm-with-claude
seo: Understanding the UAEGTM MCP Integration | UAEGTM
meta: What UAEGTM's MCP integration lets Claude or ChatGPT do: search and read inside one workspace, build lists and request confirmed reveals and exports.
featured: true
+++
UAEGTM runs an MCP server: a connection point that lets AI assistants such as Claude and ChatGPT use UAEGTM's searches on your behalf. You stay signed in to your own account, inside one workspace, and you confirm every paid step.

> [!NOTE] AI assistant connections open with customer accounts at launch. Until then, Settings → Integrations says connecting AI assistants isn't available for your account yet.

## What an assistant can do

| Group | Examples |
|---|---|
| Search | People, companies and local businesses, with UAEGTM's own filters |
| Read | Person, company and local business profiles; your saved lists; list analysis |
| Credits | Your workspace balance, prices and usage |
| Lists | Create a list and add records, if you allow it |
| Reveal | An email or phone, after you confirm the cost, if you allow it |
| Export | Prepare a CSV export of a list, after you confirm the cost, if you allow it |

## One workspace, your permissions

When you connect, you sign in to UAEGTM and choose one workspace. The assistant then works only there, and only with what your role can see. If you leave the workspace, or your role changes, the next request follows the new rules.

## Paid steps are always confirmed

Reveals and exports always take two steps:

:::steps
1. The assistant asks UAEGTM for a quote. Nothing is charged.
2. The assistant tells you the cost and asks you to agree.
3. Only after you agree does it confirm, and UAEGTM charges the workspace through the normal credit system.
:::

Retrying the same confirmation never charges twice.

## What the assistant receives

- Search results and profiles, without email or phone values. It sees which channels are on file.
- For a confirmed reveal: the field is unlocked for your workspace inside UAEGTM. Whether the value is also sent to the assistant is a UAEGTM setting, which is off for now.
- For an export: a reference to the export. You download the file in UAEGTM; its contents are never sent to the assistant.

## What stays private

UAEGTM records which tools were called, when and with what outcome. It never logs the arguments, contact values or sign-in tokens.

## Status and control

Every connection appears in **Settings → Integrations → AI Assistants (MCP)** with when it was last used. Disconnecting takes effect immediately.

## Next step

Learn the basics in [What Is Model Context Protocol (MCP)?](/help/articles/what-is-model-context-protocol-mcp), or read the overview on the [MCP page](/integrations/mcp).

+++
n: 56
title: What Is Model Context Protocol (MCP)?
slug: what-is-model-context-protocol-mcp
category: integrations-and-mcp
description: A plain-language explanation of MCP, how assistants use it to connect to services, how sign-in and permissions work, and why it's safer than sharing keys.
tags: mcp, model context protocol, ai, oauth, explained
related: understanding-the-uaegtm-mcp-integration, understanding-mcp-tools-and-permissions, connecting-uaegtm-with-chatgpt
seo: What Is Model Context Protocol (MCP)? Plain Guide | UAEGTM
meta: Model Context Protocol (MCP) explained: how AI assistants connect to services like UAEGTM, how sign-in and permissions work and what you stay in control of.
+++
Model Context Protocol, or MCP, is an open standard for connecting AI assistants to outside tools and data. Instead of each assistant building its own connection to each service, a service publishes an MCP server and any assistant that supports MCP can use it.

## An everyday comparison

Think of MCP as a standard plug. UAEGTM provides the socket, its MCP server. Claude, ChatGPT and other assistants that support MCP have the plug. Once connected, the assistant can see which **tools** UAEGTM offers, such as "search companies", and use them when your conversation needs them.

## The parts

| Part | In UAEGTM's case |
|---|---|
| MCP server | UAEGTM's connection point for assistants |
| Client | The assistant app you use, such as Claude or ChatGPT |
| Tools | Named actions, such as searching people or preparing an export |
| Sign-in | OAuth: you sign in to UAEGTM itself, never inside the assistant |
| Scopes | The permissions you grant, such as building lists or revealing contacts |

## How signing in works

MCP connections to UAEGTM use OAuth, the same kind of sign-in as "Sign in with Google":

:::steps
1. You add UAEGTM to your assistant.
2. The assistant sends you to UAEGTM's own sign-in and consent page.
3. You sign in, choose a workspace and choose what the assistant may do.
4. UAEGTM gives the assistant a short-lived access token for that choice only.
:::

You never paste a password or an API key into the assistant. Tokens are short-lived, renewed securely and can be revoked by you at any time.

## Why it's safer than sharing keys

- The assistant gets only the permissions you ticked.
- Every request is checked by UAEGTM, as if you'd made it in the app.
- Disconnecting stops access at once, without changing your sign-in.

## What MCP doesn't change

MCP doesn't give an assistant extra powers. It can't do anything in UAEGTM that your role can't, it can't see other workspaces, and paid actions still need your confirmation.

## Assistants that support MCP

Claude and ChatGPT both support MCP connections. Other clients that support MCP with OAuth 2.1 and PKCE can connect too.

> [!TIP] An assistant decides when to use a tool based on your conversation. Being specific, such as "use UAEGTM to find logistics companies in Dubai", helps it pick the right tool.

## Next step

See how UAEGTM uses MCP in [Understanding the UAEGTM MCP Integration](/help/articles/understanding-the-uaegtm-mcp-integration).

+++
n: 57
title: Connecting UAEGTM With ChatGPT
slug: connecting-uaegtm-with-chatgpt
category: integrations-and-mcp
description: How the ChatGPT connection works: adding UAEGTM as an MCP connector, signing in, choosing a workspace and permissions, and using it in a chat.
tags: chatgpt, openai, mcp, connector, ai assistant
related: connecting-uaegtm-with-claude, understanding-mcp-tools-and-permissions, managing-and-troubleshooting-integrations
seo: Connecting UAEGTM With ChatGPT Through MCP | UAEGTM
meta: How to connect UAEGTM to ChatGPT as an MCP connector: sign in, choose a workspace and permissions, and use UAEGTM searches safely in your chats.
+++
ChatGPT can use UAEGTM as an MCP connector, so you can ask for UAE companies, people and local businesses inside a ChatGPT conversation.

> [!NOTE] The ChatGPT connection has been connected and tested, and opens with customer accounts at launch. Until then, Settings → Integrations says connecting AI assistants isn't available for your account yet, and the server address isn't shown.

## What you'll need

- A UAEGTM account and a workspace where you're a member.
- A ChatGPT plan that lets you add custom MCP connectors. Check OpenAI's current documentation for which plans and settings allow it.
- UAEGTM's server address, shown in **Settings → Integrations → AI Assistants (MCP)** once connections are available.

## Connecting

:::steps
1. In ChatGPT: add a custom connector and paste UAEGTM's server address from Settings → Integrations.
2. Sign in: ChatGPT opens UAEGTM's sign-in page. Sign in with your UAEGTM account.
3. Choose a workspace: the connection works in one workspace.
4. Choose permissions: search and read is always on, list building is on by default, reveals and exports start off.
5. Approve: you return to ChatGPT, and UAEGTM's tools are available in your chats.
:::

## Using it

Ask in plain language and mention UAEGTM if ChatGPT doesn't pick the tool on its own:

- "Use UAEGTM to find restaurants in Dubai Marina with WhatsApp but no website."
- "How many logistics companies in Sharjah have 51-200 employees?"
- "Save these to a UAEGTM list called Q1 Sharjah logistics."

## Paid actions

If you allowed reveals or exports, ChatGPT first gets a quote and tells you the cost. Nothing is charged until you agree in the chat. Exports are downloaded in UAEGTM, not in ChatGPT.

## What ChatGPT sees

Only what your role can see in the chosen workspace. Results don't include email or phone values; ChatGPT sees which channels are on file.

## Disconnecting

Disconnect in **Settings → Integrations → AI Assistants (MCP)**. ChatGPT's next request is refused. You can also remove the connector inside ChatGPT.

## Next step

Using Claude instead? See [Connecting UAEGTM With Claude](/help/articles/connecting-uaegtm-with-claude).

+++
n: 58
title: Connecting UAEGTM With Claude
slug: connecting-uaegtm-with-claude
category: integrations-and-mcp
description: How the Claude connection works: adding UAEGTM as a custom connector, signing in, choosing a workspace and permissions, and confirming paid steps.
tags: claude, anthropic, mcp, connector, ai assistant
related: connecting-uaegtm-with-chatgpt, understanding-mcp-tools-and-permissions, understanding-the-uaegtm-mcp-integration
seo: Connecting UAEGTM With Claude Through MCP | UAEGTM
meta: How to connect UAEGTM to Claude as a custom connector: sign in, pick a workspace and permissions, and use UAEGTM searches and confirmed reveals in Claude.
+++
Claude can use UAEGTM as a custom connector through MCP. Once connected, you can ask Claude to search UAEGTM, read profiles, build lists and, if you allow it, request reveals and exports you confirm in the chat.

> [!NOTE] The Claude connection has been connected and tested end to end, including confirmed reveals and exports, and opens with customer accounts at launch. Until then, Settings → Integrations says it isn't available for your account, and the server address isn't shown.

## What you'll need

- A UAEGTM account and a workspace where you're a member.
- A Claude plan that supports custom connectors. Check Anthropic's current documentation for availability.
- UAEGTM's server address, shown in **Settings → Integrations → AI Assistants (MCP)** once connections are available.

## Connecting

:::steps
1. In Claude: add a custom connector and paste UAEGTM's server address.
2. Sign in: Claude opens UAEGTM's sign-in page in your browser.
3. Choose a workspace: the connection works in one workspace only.
4. Choose permissions: tick what Claude may do. Reveals and exports start switched off.
5. Approve: you return to Claude, and the UAEGTM connector is ready.
:::

## Using it

- "Find founders of tech companies in Dubai with 11-50 employees."
- "Analyse my UAEGTM list 'Abu Dhabi clinics': how many have a phone on file?"
- "What's my UAEGTM credit balance?"

Claude chooses UAEGTM's tools when your request needs them. Naming UAEGTM helps.

## Confirmed reveals

If you allowed reveals, Claude asks UAEGTM for a quote first and tells you the cost. Only when you agree does it confirm. The detail is then unlocked for your workspace in UAEGTM. Whether the value is also shown in Claude depends on a UAEGTM setting that's off for now, so you'll see it in UAEGTM.

## Exports

Claude can prepare an export of a list after you confirm the cost. The file is never sent through Claude: you download it from the Exports page in UAEGTM, free to re-download for 7 days.

## Disconnecting

Disconnect in **Settings → Integrations → AI Assistants (MCP)**, or remove the connector in Claude. UAEGTM refuses the next request immediately.

> [!TIP] Use one connection per workspace. If you work in several workspaces, connect each one separately so it's always clear where a search runs and whose credits a reveal uses.

## Next step

See exactly what each permission covers in [Understanding MCP Tools and Permissions](/help/articles/understanding-mcp-tools-and-permissions).

+++
n: 59
title: Understanding MCP Tools and Permissions
slug: understanding-mcp-tools-and-permissions
category: integrations-and-mcp
description: Every UAEGTM MCP tool, the permission each needs, which permissions are on by default, and the checks UAEGTM runs on every call.
tags: mcp tools, permissions, scopes, reveal, export
related: understanding-the-uaegtm-mcp-integration, managing-connected-application-permissions, connecting-uaegtm-with-claude
seo: Understanding UAEGTM MCP Tools and Permissions | UAEGTM
meta: Every UAEGTM MCP tool and the permission it needs: search and read, list building, confirmed reveals and exports, the defaults and checks on every call.
+++
When you connect an assistant, you choose permissions on UAEGTM's consent page. Each permission unlocks a group of tools.

## Permissions and their tools

| Permission | Default | Tools |
|---|---|---|
| Search and read | Always on | search_people, search_companies, search_local_businesses, get_person_profile, get_company_profile, get_local_business_profile, list_saved_lists, get_list_records, analyze_list, get_credit_balance, get_credit_usage |
| Build lists | On | create_list, add_records_to_list |
| Reveal contacts | Off | reveal_person_email, reveal_person_phone |
| Export | Off | prepare_export |

## What the tools return

- **Searches** return records with which channels are on file, never email or phone values.
- **Profiles** return a record's details. Contact values appear only if your workspace already unlocked them and UAEGTM allows returning them to assistants, which is off for now.
- **analyze_list** returns counts and breakdowns for a list, never values.
- **get_credit_balance** includes the current reveal prices, limits and whether spending is paused.
- **get_credit_usage** shows usage by product, and by member only for owners and admins.

## Paid tools

reveal_person_email, reveal_person_phone and prepare_export always take two calls. The first returns the cost and a confirmation token and charges nothing. The second, after you agree, confirms. Already-unlocked fields cost nothing. An email reveal is checked before charging, and an undeliverable email costs nothing.

## Checks on every call

Before any tool runs, UAEGTM checks that:

:::steps
1. MCP is switched on for UAEGTM.
2. Your connection is still active; disconnecting applies immediately.
3. The tool is allowed and you granted its permission.
4. Sign-in and launch controls allow you to use UAEGTM.
5. You're still a member of the workspace, and it's active.
6. The connection is within its rate limit.
:::

Then the tool uses the same services as the app, including your role's permissions, the workspace's security policies and spending limits.

> [!NOTE] Security policies apply to assistants too. If your owner limits reveals to owners and admins, a member's assistant can't reveal either.

## Changing permissions

To change what an assistant may do, disconnect it and connect again, choosing the permissions you want. See [Managing Connected Application Permissions](/help/articles/managing-connected-application-permissions).

## Next step

Fix common connection problems in [Managing and Troubleshooting Integrations](/help/articles/managing-and-troubleshooting-integrations).

+++
n: 60
title: Managing and Troubleshooting Integrations
slug: managing-and-troubleshooting-integrations
category: integrations-and-mcp
description: Check, reconnect and disconnect Slack, Google Sheets and AI assistant connections, and fix the most common problems with each.
tags: troubleshooting, slack, google sheets, mcp, reconnect
related: understanding-uaegtm-integrations, connecting-google-sheets, managing-connected-application-permissions
seo: Managing and Troubleshooting UAEGTM Integrations | UAEGTM
meta: Manage and fix UAEGTM integrations: test the Slack webhook, reconnect Google Sheets, retry deliveries and disconnect or reconnect AI assistants.
+++
Every integration is managed in **Settings → Integrations**. This article covers checking each one and fixing the usual problems.

## Slack

**Setting it up** (owner only): in Slack, create an app with Incoming Webhooks turned on, add it to the channel you want and copy the webhook address, which starts with https://hooks.slack.com/services/. In UAEGTM, choose **Connect Slack**, paste the address and pick what to post about: low credit balance, team changes and credit purchases. The address is stored encrypted and never shown again.

| Problem | Fix |
|---|---|
| Nothing arrives | Choose **Send a test message**. If it fails, the error is shown under the card |
| Wrong channel | Paste a new webhook address for the right channel |
| Too many messages | Untick the events you don't need |
| Webhook removed in Slack | Paste a new address, or disconnect Slack |

## Google Sheets

| Problem | Fix |
|---|---|
| "Reconnect needed" | Choose **Reconnect Google Sheets** and allow access again |
| "Needs permission to create and edit" | Reconnect and keep the spreadsheet permission ticked |
| "You cancelled on Google's page" | Choose Connect again and complete Google's steps |
| "That sign-in took too long or was already used" | Start connecting again |
| A delivery failed | Retry from the Exports page, or download the same export as CSV, free within 7 days |

Nothing is charged twice when you retry or download instead.

## AI assistants

| Problem | Fix |
|---|---|
| "Isn't available for your account yet" | Assistant connections open at launch |
| The assistant says access is refused | The connection was disconnected, you left the workspace, or a limit was reached. Connect again or check your role |
| A reveal is refused | Your role, a security policy, a spending limit or the balance stopped it. The assistant gets the same message as the app |
| Too many requests | The connection's rate limit was reached. Wait a minute |
| Wrong workspace | Disconnect and connect again, choosing the right workspace |

## Disconnecting

- Slack: owners choose **Disconnect** on the Slack card.
- Google Sheets: each member disconnects their own account. Exported spreadsheets stay in Drive.
- Assistants: disconnect your own connection; owners can disconnect anyone's. Access stops immediately.

> [!TIP] Review AI assistant connections once a month. The card shows when each was last used, so old connections are easy to spot and remove.

## Still stuck?

Open a support request from **Support** in the sidebar and say which integration, what you did and the message you saw. See [Contacting UAEGTM Support](/help/articles/contacting-uaegtm-support).
