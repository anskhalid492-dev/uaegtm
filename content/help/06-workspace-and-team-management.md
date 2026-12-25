+++
n: 44
title: Understanding Workspaces
slug: understanding-workspaces
category: workspace-and-team-management
description: What a workspace holds, how members share it, belonging to several workspaces, and what stays separate between them.
tags: workspace, team, members, credits, lists
related: setting-up-your-workspace, understanding-workspace-roles, how-workspace-data-isolation-works
seo: Understanding Workspaces in UAEGTM | UAEGTM
meta: What a UAEGTM workspace holds: members, credits, lists, saved searches, exports and settings, how teams share it and what stays separate between workspaces.
+++
A workspace is your team's shared space in UAEGTM. It holds everything the team builds and spends, so work doesn't belong to one person's account.

## What a workspace holds

| In the workspace | Notes |
|---|---|
| Members | Each with a role: owner, admin or member |
| Credits | One shared balance, with optional monthly limits |
| Revealed details | Revealed once, visible to the whole team |
| Lists and the Pipeline | Shared lists for everyone; private lists for their creator |
| Saved searches | Shared or private |
| Exports | With their 7-day re-download |
| Settings | Name, preferences, security policies, integrations and billing |

Your **account** is separate: your name, sign-in, notification choices and personal preferences belong to you, whichever workspace you're in.

## One team, one workspace

Most teams need a single workspace. Everyone reveals from the same balance, and a detail one person reveals is free for everyone else. Splitting a team across workspaces means paying twice for the same contacts.

## Several workspaces

You can belong to more than one workspace, for example as an agency working for several clients. Switch between them from the workspace menu. Each workspace has its own:

- Credits and spending limits.
- Revealed details: revealing a contact in one workspace doesn't unlock it in another.
- Lists, searches, exports and research.
- Members and settings.

To create another, use **New workspace** from the workspace menu. Free trials are limited to one per person, so a second workspace doesn't receive another trial.

## Who owns it

The person who creates a workspace is its **owner**. The owner controls billing, security policies, integrations and spending limits, and can transfer ownership to another member. See [Understanding Workspace Roles](/help/articles/understanding-workspace-roles).

## Workspace status

A workspace can be restricted by UAEGTM, for example while an account question is resolved. While restricted, reveals, exports, credit purchases and invitations are paused; searching and lists still work. The owner is told why and what to do.

> [!NOTE] Workspaces are kept strictly apart. Every request is checked on the server against your membership, so nobody can see another workspace's lists, credits or activity. See [How Workspace Data Isolation Works](/help/articles/how-workspace-data-isolation-works).

## Next step

Bring your team in with [Inviting Team Members](/help/articles/inviting-team-members).

+++
n: 45
title: Inviting Team Members
slug: inviting-team-members
category: workspace-and-team-management
description: How owners and admins invite colleagues, choose their role, limit invitations to company domains, and what the invited person needs to do.
tags: invite, team, members, invitation, domains
related: understanding-workspace-roles, managing-team-permissions, understanding-workspaces
seo: Inviting Team Members to a UAEGTM Workspace | UAEGTM
meta: How UAEGTM owners and admins invite colleagues, pick a role, restrict invitations to company email domains, and what invited people need to do.
+++
Invite colleagues so they can search, reveal and work from the same lists and credit balance. Owners and admins can invite.

## Send an invitation

:::steps
1. Open Team: in the sidebar under Workspace, or Settings, then Team & permissions.
2. Choose Invite: enter your colleague's work email.
3. Pick a role: member or admin. You can invite only to roles at or below your own.
4. Send: they receive an email with a link to join.
:::

## How invitations work

| Rule | Detail |
|---|---|
| For one address | Only the invited email can accept it |
| Single use | It works once |
| Valid for 7 days | After that, send a new one |
| Visible on Team | Pending invitations are listed until accepted or withdrawn |

You can withdraw a pending invitation from the Team page.

## What the invited person does

They open the link, sign in or create an account with the invited email, and land in your workspace. If they already have a UAEGTM account with that email, they simply join. They don't need to create a workspace of their own.

> [!WARNING] The invitation only works for the address it was sent to. If your colleague signs in with a different email, for example a personal Google account, the invitation won't apply. They should use the invited address.

## Limiting invitations to your company

The owner can allow invitations only to your company's email domains. Set it in **Settings → Security policies → Who can be invited**, for example company.ae. Invitations to any other domain are refused on the server.

## Invitations and launch controls

While UAEGTM prepares to launch, access can be limited to invited teams. An invitation never overrides those controls: if sign-in isn't open for your account type, the invited person sees a message explaining that.

## Invitations to a restricted workspace

A restricted workspace can't send new invitations until the restriction is lifted.

## After they join

New members start with the role you chose. They spend from the workspace balance within any limits the owner has set, and see shared lists and searches straight away. Owners can set a monthly allowance for them in **Spending limits**.

## Next step

Decide who can do what in [Understanding Workspace Roles](/help/articles/understanding-workspace-roles).

+++
n: 46
title: Understanding Workspace Roles
slug: understanding-workspace-roles
category: workspace-and-team-management
description: What owners, admins and members can each do in a UAEGTM workspace, from searching and revealing to billing, policies and ownership.
tags: roles, owner, admin, member, permissions
related: managing-team-permissions, inviting-team-members, understanding-workspaces
seo: Understanding Workspace Roles: Owner, Admin, Member | UAEGTM
meta: What UAEGTM owners, admins and members can each do: search, reveal and export, manage people and usage, billing, security policies and ownership.
+++
Every member of a workspace has one of three roles. Roles decide what each person can do, and UAEGTM checks them on the server for every action, not just by hiding buttons.

## The three roles

| Can… | Member | Admin | Owner |
|---|---|---|---|
| Search, open profiles, use Habibi | Yes | Yes | Yes |
| Save to lists, use the Pipeline | Yes | Yes | Yes |
| Reveal contact details and export | Yes, unless limited | Yes | Yes |
| See the shared balance and their own usage | Yes | Yes | Yes |
| See every member's usage and download the report | | Yes | Yes |
| Invite, remove and change members' roles | | Yes | Yes |
| Edit workspace details | | Yes | Yes |
| See all of the workspace's support requests | | Yes | Yes |
| Buy credits | | | Yes |
| Spending limits | | | Yes |
| Security policies and integrations such as Slack | | | Yes |
| Transfer ownership, delete the workspace | | | Yes |

## Authority goes down, not up

You can only act on, or grant, roles at or below your own. An admin can invite members and admins and change a member to admin, but can't change the owner. Only the owner can transfer ownership.

## Limiting reveals and exports

The owner can make reveals, exports or both available only to owners and admins, in **Settings → Security policies**. Members can still search, save lists and see details already unlocked. See [Managing Team Permissions](/help/articles/managing-team-permissions).

## Lists and roles

- Shared lists are visible to everyone in the workspace, and any member can add or remove records.
- Renaming or deleting a shared list needs its creator, an admin or the owner.
- Private lists belong to their creator alone.

## Choosing roles

| Person | Suggested role |
|---|---|
| Founder or budget holder | Owner |
| Sales or marketing manager | Admin |
| SDR, researcher, agency staff | Member |

> [!TIP] Keep the number of admins small. Admins can invite people and change roles, so treat the role like a key to the office.

## Changing a role

Owners and admins change roles on the Team page. The change applies at once, including on the server for the next action.

## Next step

Set the limits that go with roles in [Managing Team Permissions](/help/articles/managing-team-permissions).

+++
n: 47
title: Managing Team Permissions
slug: managing-team-permissions
category: workspace-and-team-management
description: The controls that shape what your team can do: roles, security policies for reveals, exports and invitations, and per-member spending.
tags: permissions, security policies, reveals, exports, invitations
related: understanding-workspace-roles, understanding-workspace-spending-limits, inviting-team-members
seo: Managing Team Permissions and Security Policies | UAEGTM
meta: How to manage team permissions in UAEGTM: roles, security policies for reveals, exports and invites, plus member spending limits and pauses.
+++
Permissions in UAEGTM come from three layers: each person's role, the workspace's security policies and the owner's spending limits. Together they decide who can reveal, export, invite and spend.

## Layer 1: roles

Roles set the baseline: members work with data, admins manage people, the owner manages money and policies. See [Understanding Workspace Roles](/help/articles/understanding-workspace-roles).

## Layer 2: security policies

Owners set these in **Settings → Security policies**. They apply to everyone in the workspace and are checked on the server for every invitation, export and reveal.

| Policy | Effect |
|---|---|
| Only owners and admins can reveal contact details | Members can't reveal; they still search and see details already unlocked |
| Only owners and admins can export | Members can't create exports or download them |
| Who can be invited | Invitations only to the email domains you list |

## Layer 3: spending

In **Settings → Spending limits**, the owner can:

- Set a monthly limit for the whole workspace.
- Set a monthly allowance for each member.
- Pause a member's spending entirely.

Both the workspace limit and the member's own allowance must allow a charge. See [Understanding Workspace Spending Limits](/help/articles/understanding-workspace-spending-limits).

## Common setups

| Team | Setup |
|---|---|
| Small team, shared budget | Everyone can reveal; workspace monthly limit only |
| Agency with junior researchers | Researchers are members; reveals limited to owners and admins |
| Large SDR team | Member allowances per person; exports limited to owners and admins |

## How members see limits

When a policy or limit blocks an action, the member sees a clear message saying why, for example that only owners and admins can export. They're never charged for a blocked action.

> [!NOTE] Policies never hide data that's already unlocked. A member who can't reveal still sees every detail the workspace has revealed.

## Checking what happened

The **Activity log** in Settings shows workspace events such as role changes and policy changes. **Team usage** shows who spent what.

## Next step

Track spending by person in [Understanding Team Usage Reports](/help/articles/understanding-team-usage-reports).

+++
n: 48
title: Understanding Team Usage Reports
slug: understanding-team-usage-reports
category: workspace-and-team-management
description: How Team usage shows credits consumed by period, product and member, straight from the credit ledger, and how to download it as a CSV.
tags: team usage, report, credits, csv, members
related: monitoring-individual-member-credit-usage, understanding-workspace-spending-limits, what-are-uaegtm-credits
seo: Understanding Team Usage Reports in UAEGTM | UAEGTM
meta: How UAEGTM's Team usage report shows credits consumed by period, product and member, read from the credit ledger, and how to download it as a CSV.
+++
**Team usage**, in Settings, shows where your workspace's credits went. Every figure comes from the workspace's credit ledger, the same record every charge is written to, so the report always reconciles with the balance.

## Who sees what

| Role | Sees |
|---|---|
| Owner and admins | Every member's usage, and can download the CSV |
| Members | Their own usage only |

## What's in the report

- **Credit balance**: available, and reserved for running exports.
- **Consumed in period** and **consumed, all time**.
- **Credits consumed per period**: a chart by day, week or month.
- **Usage per member**: credits consumed by each person.
- **Usage by product**: People, Companies, Local businesses and so on.
- **Credit activity**: every credit-consuming entry for your filters, newest first, with a ledger reference. Contact values are never shown.

## Choosing the period

The report starts with the last 30 days. Choose your own dates to compare months or report on a campaign. Dates are UAE calendar dates.

## How charges are counted

- A reveal or export counts on the day it was charged, for the person who made it.
- Reserved credits for a running export aren't consumed unless the export completes.
- Refunds are subtracted on the day they were made, from the member the original charge belonged to.

So the report shows what was actually consumed, not what was attempted.

## Download as CSV

Owners and admins can choose **Download CSV** for the filters on screen. The file holds dates, members, actions, products and credits. It never holds contact values.

> [!TIP] Run the report at the end of each month alongside Spending limits. Together they show whether allowances match how people actually work.

## People who left

A member who has left the workspace still appears in past usage, marked as no longer in the workspace, so totals stay complete.

## Next step

Look at one person in detail with [Monitoring Individual Member Credit Usage](/help/articles/monitoring-individual-member-credit-usage).

+++
n: 49
title: Understanding Workspace Spending Limits
slug: understanding-workspace-spending-limits
category: workspace-and-team-management
description: How the owner's monthly workspace limit and member allowances work, what happens when a limit is reached, and the 80% and 100% alerts.
tags: spending limits, monthly limit, allowance, alerts, budget
related: monitoring-individual-member-credit-usage, understanding-team-usage-reports, managing-team-permissions
seo: Understanding Workspace Spending Limits in UAEGTM | UAEGTM
meta: How UAEGTM spending limits work: the owner's monthly workspace limit, member allowances and pauses, what happens at the limit, and 80% and 100% alerts.
+++
Spending limits keep credit use predictable. They decide how many credits the workspace and each member may use per calendar month. Limits don't buy credits or change the balance; they only cap how fast it's spent.

## Two kinds of limit

| Limit | Set by | Applies to |
|---|---|---|
| Workspace monthly limit | The owner | Everyone's spending combined |
| Member allowance | The owner | One person's spending |

A charge goes through only if both the workspace limit and the member's own allowance allow it. UAEGTM may also apply its own cap to a workspace; when there are two workspace limits, the lower one applies.

## Setting the workspace limit

:::steps
1. Open Settings, then Spending limits. Only the owner can change it.
2. Enter a monthly limit in credits, or leave it empty for no limit.
3. Save. The page shows how much has been used this month and what remains.
:::

Lowering the limit below what's already been used this month stops further spending until the next month.

## Member allowances

In the same page, the owner can give each member a monthly allowance, or pause their spending. A paused member can still search, save lists and see details already unlocked.

## When a limit is reached

Reveals and exports are paused until the limit is raised or the month ends. The person sees a message explaining which limit stopped them. Nothing is charged for the refused action.

## Months

Limits count by UAE calendar month. Each month starts again at zero; past months stay in the history.

## Alerts

Owners and admins get an email when the workspace reaches 80% and 100% of a limit, once per month for each level. A member also gets one when their own allowance reaches those levels. Each person can turn these emails off in **Settings → Notifications**.

## History

Every change to the workspace limit and to member allowances is kept, newest first, with who made it and when. History can't be edited.

> [!NOTE] Limits are enforced by the database itself, at the moment of the charge. Two people revealing at once can't push the workspace past its limit.

## Next step

See per-person usage in [Monitoring Individual Member Credit Usage](/help/articles/monitoring-individual-member-credit-usage).

+++
n: 50
title: Monitoring Individual Member Credit Usage
slug: monitoring-individual-member-credit-usage
category: workspace-and-team-management
description: See how many credits one person has used, how close they are to their allowance, and what they spent them on, and adjust their limit.
tags: member usage, allowance, credits, monitoring, team
related: understanding-team-usage-reports, understanding-workspace-spending-limits, understanding-workspace-roles
seo: Monitoring Individual Member Credit Usage in UAEGTM | UAEGTM
meta: How owners and admins monitor one member's UAEGTM credit usage, their remaining allowance and activity, and how owners adjust or pause their spending.
+++
Sometimes you need to know about one person: how much have they used this month, what did they spend it on, and should their allowance change? UAEGTM answers all three from the same ledger as the rest of your reports.

## Where to look

| Question | Page |
|---|---|
| How much has this person used? | Team usage, Usage per member |
| What did they spend it on? | Team usage, Credit activity, filtered to the person |
| How close are they to their allowance? | Spending limits |
| How has their allowance changed? | Spending limits, Limit changes |

## Check a member's usage

:::steps
1. Open Settings, then Team usage. Owners and admins see everyone.
2. Pick the period: the last 30 days by default, or your own dates.
3. Find the person in Usage per member: their credits consumed in the period.
4. Filter Credit activity to them: every charge, newest first, with the action and product.
:::

Contact values never appear in usage reports; you see the action, the product and the credits.

## Check their allowance

On **Spending limits**, each member shows their monthly allowance, how much they've used this month and the remaining allowance. A member over 80% of their allowance is marked.

## Adjust or pause

The owner can:

- Raise or lower the member's monthly allowance.
- Remove the allowance, so only the workspace limit applies.
- Pause their spending entirely.

Changes apply immediately and are kept in the limit history.

## What members see themselves

Members see their own usage on Team usage and their own allowance, so nobody is surprised by a limit. They don't see other people's usage.

> [!TIP] If one person's usage jumps, check Credit activity before changing anything. A large export or a bulk reveal from a big list explains most spikes.

## Usage after someone leaves

Past usage stays in the report under their name, marked as no longer in the workspace. Their allowance no longer applies once they've left.

## Next step

Review the rest of the workspace's controls in [Managing Workspace Settings](/help/articles/managing-workspace-settings).

+++
n: 51
title: Managing Workspace Settings
slug: managing-workspace-settings
category: workspace-and-team-management
description: A tour of every workspace setting: general details, team, credits, spending limits, data and resources, integrations, security policies, billing and activity.
tags: settings, workspace settings, preferences, activity log, billing
related: how-to-navigate-the-platform, managing-team-permissions, managing-your-account-profile
seo: Managing Workspace Settings in UAEGTM | UAEGTM
meta: A tour of UAEGTM workspace settings: general details, team, credits, spending limits, data and resources, integrations, security policies and billing.
+++
Settings has two halves: what's yours alone, and what belongs to the workspace. This article covers the workspace half. What you can change depends on your role.

## The workspace settings

| Setting | What it holds | Who can change it |
|---|---|---|
| General | Workspace name, website and details | Owner, admins |
| Team & permissions | Members, roles, invitations | Owner, admins |
| Credits | Balance, credits received and expiry | View: everyone |
| Spending limits | Workspace limit, member allowances | Owner |
| Team usage | Credits consumed by period and member | Owner, admins (members see their own) |
| Data & resources | Lists and saved searches, shared and your private ones | Depends on the item |
| Integrations | Slack, Google Sheets, AI assistants | Owner for Slack; each member for their own Google and assistant connections |
| Security policies | Who can reveal, export and be invited | Owner |
| Billing | Buying credits, purchase history | Owner |
| Activity log | Workspace events | Owner, admins |

## Your own settings

| Setting | What it holds |
|---|---|
| Profile | Your name, job title, phone and photo |
| Login & security | How you sign in and the devices signed in to your account |
| Preferences | Search defaults, target markets, time zone and date format |
| Notifications | Which emails you receive |

These follow you into every workspace you belong to.

## The activity log

The activity log records workspace events, such as members joining, role changes, policy changes and limit changes, with who did it and when. It shows ids and names, never contact values.

## Workspace preferences and your preferences

Target markets and business preferences set during setup shape suggestions, such as Habibi research's emirates. They never hide records from a search.

## Transferring ownership

The owner can transfer ownership to another member. The new owner takes over billing, policies and limits, and the previous owner becomes an admin.

> [!WARNING] Deleting a workspace closes it for every member and withdraws its pending invitations. Only the owner can do it, by typing the workspace name, and UAEGTM may ask you to sign in again first.

## Next step

See how integrations fit in with [Understanding UAEGTM Integrations](/help/articles/understanding-uaegtm-integrations).
