# Email verification on reveal: technical proposal

**Status:** Confirmed and built on staging (C-80, founder 2026-12-19: "Add our own email verification, we will add the API in our backend"). Instead of one hard-coded provider, the adapter is configured in Admin → Email verification from the provider's documentation (address, method, key placement, status field, value mapping); unmapped values are Unknown, never Valid. Exports don't verify emails yet (follow-up).

## 1. What exists today

| Area | Finding |
|---|---|
| Reveal flow | `reveal.preview` → `reveal.confirm` (`src/lib/workspaces/actions.ts`, `src/lib/b2b/reveals.ts`). Confirm reruns every check: `credits.use` permission, the launch gate, the L3 real-data block and the privacy port. It then calls `confirmUnlock()` (`src/lib/credits/unlocks.ts`), which charges, unlocks the contact point and journals the change in **one atomic D1 batch**, keyed by `reveal:<idempotency key>`, with the quote token checked. A failed batch charges nothing. |
| Where emails live | Values are contact points in the identity database. The kinds are `work_email`, `generic_email` and `personal`. A reveal unlocks the contact point (`product = 'identity'`), so one value is never charged twice in a workspace. |
| Existing verification data | `email_status_source` in the B2B database (and the `email_reported_verified` search flag). This is **what the source file claimed**, never our check. UAEGTM has no verification of its own today. |
| Secret storage | AI provider keys are AES-GCM encrypted in `app_settings` with `AI_CONFIG_KEY_n` master keys (`src/lib/ai/settings.ts`). Keys are never returned, shown or logged, and keys are versioned. |
| Keyed hashes | `PRIVACY_HASH_KEY_n` (HMAC-SHA-256) already fingerprints identifiers for suppression, with the same versioning. |
| Admin settings | AI integrations is the pattern to copy: a masked key, replace/disable, test connection, last test result, and an audit log entry for every change. |

## 2. Before I can build it: decisions needed

1. **Which provider.** Examples include ZeroBounce, NeverBounce, Kickbox, Bouncer and MillionVerifier. Please name the provider and its API documentation. I'll build its adapter from those docs only, and I won't assume a response format. A generic "custom endpoint + mapping" adapter is possible, but I recommend against it for v1: a mis-mapped field could turn an error into a "valid" result, and a free-form endpoint is a data-exfiltration risk.
2. **It's a new paid service** (C-50). Per-check costs are charged by the provider, so it needs your approval. I'll record cost only when the provider's API reports it, and I won't estimate it.
3. **Legal (L3).** Sending an address to a verifier means a third party processes personal data. The provider needs a DPA, a known processing region and a retention policy. Real data stays blocked until L3 regardless. Until then only synthetic data is verified, against the provider's test addresses or the mock.
4. **Policy defaults** (my recommendations):
   - Only **Valid** passes.
   - Catch-all is allowed only if an admin switches it on.
   - Unknown never passes.
   - Results are valid for 30 days.

## 3. Statuses

`valid`, `invalid`, `disposable`, `catch_all`, `unknown` and `unverified` (never checked by us).

- Each adapter maps the provider's documented values into these. Anything it doesn't recognise becomes `unknown`, never `valid`.
- A provider error, timeout or rate limit is **not a status**: it is an outcome (`provider_error`, `timeout`, `rate_limited`), so it is never stored as a verification result.

## 4. Database (migration `core/0026_email_verification.sql`, additive)

**`email_verifications`: the cache, one row per address**
- **Key.** The primary key is `fingerprint`, the HMAC of the normalised address (lower-case, trimmed), plus `key_version`. The address itself is never stored here.
- **Result fields.** `status`, `provider`, `provider_category` (the provider's short code, for diagnostics), `verified_at`, `expires_at` and `cost_units` (only if the provider reports it).
- **In-progress lease.** `lease_until` and `lease_id` let one request verify while concurrent ones wait.

**`email_verification_events`: append-only, for monitoring**
- Fields: `fingerprint`, `workspace_id`, `outcome`, `cache_hit`, `latency_ms`, `http_status` and `at`.
- No address, and no raw provider response.

**Settings** live in `app_settings` as `email_verification`:
- The provider, the encrypted key (reusing the AES-GCM helper and its master-key family) and `enabled`.
- The policy (`allow_catch_all`) and `validity_days`.
- Timeouts, the last successful request and the last test.

**Rollback:** drop the two tables and delete the setting. Nothing references them.

## 5. Transaction sequence (`reveal.confirm` with email selected)

1. All existing checks, unchanged: session, workspace, `credits.use`, the gate, the L3 block and the privacy port.
2. Work out the email targets **this workspace hasn't unlocked yet**. Already-unlocked emails are free and need no check.
3. For each one, compute the fingerprint from the **actual target value on the server**. A cached result therefore can't authorise a different address.
4. **Cache:** use a cached row only if `expires_at > now`.
5. **Otherwise call the provider from the server:**
   - Take a lease first (a conditional `UPDATE … WHERE lease_until < now`). A concurrent request for the same address waits briefly, then reads the result.
   - Timeout of 8 s. One retry with jitter, on a timeout or a 5xx only.
   - On a 429, no retry: the request fails as "busy".
   - A KV circuit breaker skips calls for 60 s after repeated failures. Search never calls the verifier, so it isn't affected.
6. Normalise the result and store it (and the event).
7. Apply the policy:
   - **Every email passes:** go on to `confirmUnlock()` exactly as today. Verification never charges, and the charge happens only in that atomic batch.
   - **Some emails fail:** nothing is charged. The response is `verification_excluded` with a fresh quote that leaves them out, and the customer confirms again. This uses the same pattern as `quote_changed`.
   - **Any provider outcome or error:** nothing is charged, nothing is revealed and nothing is marked verified. The customer sees "We couldn't verify this email right now. Try again in a minute."
8. Phones are unaffected.

**What makes it safe:**
- Repeated clicks reuse the idempotency key, so there is one charge at most.
- A failed reveal after a good verification charges nothing, and a retry reuses the cached result.
- Member limits, spending blocks and refunds stay in `confirmUnlock()`, untouched.

**Bulk reveals:** checks run 5 at a time, with a cap I'd set at 25 unverified emails per request at first. A larger selection is refused with a clear message until a background verification job is approved.

## 6. Customer interface

- **After reveal:** the address with a green **Verified** badge, only for our own `valid` result. Other labels are Invalid, Disposable, Catch-all and Unverified.
- **Source claims** stay a separate, neutral label: "Source reports verified".
- **Before reveal:** no address. I propose showing no badge either, to keep it simple. The alternative is to show our status from the cache, which never reveals the address. It's your call.
- **Admin:** an **Email verification** page shows provider settings, policy, test connection and health. Usage counts come from the events table, cache-hit rate included; cost appears only when the provider reports it.

## 7. Tests

**Unit tests:** adapter mapping from the provider's documented examples.

**Real-D1 tests (mock provider) cover:**
- valid, invalid, disposable, catch-all (both policy settings) and unknown;
- timeout, bad key (401), rate limit (429) and an unrecognised body;
- repeated and concurrent reveals (one charge, one provider call);
- an expired cache entry;
- workspace isolation and insufficient credits;
- a failed unlock after verification;
- **no ledger change on every failing path**;
- the existing reveal, refund and member-limit tests still pass.

**Browser test:** the blocked-reveal message and the Verified badge.

No paid API calls in tests.

## 8. Estimate

About 2–3 days after the provider is chosen. Staging only.
