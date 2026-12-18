# Habibi: filters it can use

Status: **Confirmed** (built on staging, C-70, 2026-12-18). Source of truth in code: `src/lib/habibi/interpret.ts`.

Habibi turns a sentence into the **same URL filters the search pages use** (`src/lib/search/url-state.ts`), then the existing search APIs run them (`/api/app/b2b-search`, `/api/app/search`). It is not a second search engine: no new query paths, counts or sorting.

## How a message is handled

1. The browser sends the message (≤ 500 characters), the current search (product + URL filters) and up to 6 earlier turns of this tab's conversation to `POST /api/app/habibi`.
2. The server checks session, launch controls, same origin, workspace membership (`workspace.view`), that a provider is configured, the burst limit (12 a minute per person, per instance) and the admin-set daily limits (UAE day).
3. One call to the active provider (OpenAI Chat Completions with Structured Outputs, or Gemini `generateContent` with a JSON response schema), 15 s timeout. Identical questions with identical state are answered from a 10-minute per-instance cache and don't count.
4. The answer must match the JSON schema below. Then **every value is checked** against what the searches accept. Unknown values are dropped and listed to the customer as "Not applied"; malformed answers apply nothing.
5. The server returns `{ action, product, reply, params, ignored }`, never records. `action = search` replaces the URL filters; `clarify` and `unsupported` leave them as they were.

## What is sent to the provider

Only: the latest message, recent turns of this tab's conversation, the current filters, and the allowed values (seniority, function, emirate, size ids, industry values of published companies, local category names). **Never** search results, record names, contact values, counts, or who the customer or workspace is (C-70, founder: "Minimal only").

## Allowed filters

| Filter (URL key) | People | Companies | Local | Allowed values |
|---|---|---|---|---|
| `q` keywords | name or job title (every word must match) | name or domain | name or category | text, ≤ 80 characters |
| `seniority` / `_not` | ✓ | | | `SENIORITY` ids (`src/lib/b2b/labels.ts`) |
| `function` / `_not` | ✓ | | | `FUNCTIONS` ids |
| `emirate` / `_not` | ✓ | ✓ (HQ) | ✓ | codes from the `emirates` table (`AE-DU`…) |
| `industry` / `_not` | ✓ (company's) | ✓ | | distinct `industry` of published companies (≤ 300) |
| `size` / `_not` | ✓ (company's) | ✓ | | `SIZE_BANDS` ids |
| `category` / `_not` | | | ✓ | active `taxonomy_nodes` categories |
| `has` | email, direct_phone, linkedin, company_phone, email_reported_verified | website, linkedin, phone, generic_email, facebook, x | 13 channels | per product |
| `employees`, `founded` | | ✓ (ranges) | | integers; year 1800–this year |

Not available to Habibi (and said so when asked): sorting other than by name, revenue described in words, technologies, funding, hiring, news, saved searches, a specific company by name for People (`company=` needs a company id).

## Known limits (explained to customers when they come up)

- Job titles are keyword matches where **every word** must match, so several titles can't be OR-ed. Habibi uses seniority and function for "CEOs or directors".
- People can be filtered by company **size band**, not exact headcount.
- `has=email` doesn't separate work from personal email.
- Local business data isn't published to customers in test environments, so local searches return no results there.

## Response schema (both providers)

`action` (search | clarify | unsupported), `product` (people | companies | local), `reply`, `keywords`, `include` and `exclude` (each with `seniority, function, emirate, industry, size, category` string arrays, ≤ 12), `has` (enum of all flags), `employees_min/max`, `founded_min/max` (integer or null), `unsupported` (short phrases). Every property is required; no extra properties (OpenAI strict mode).

## Provider docs checked (2026-12-18)

- OpenAI Structured Outputs: https://developers.openai.com/api/docs/guides/structured-outputs
- Gemini structured output: https://ai.google.dev/gemini-api/docs/structured-output
