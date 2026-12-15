# Synthetic test data

- Status: **Confirmed** (C-49, founder 2026-12-14)

Until L3 is reviewed, every feature that processes contact values (Normalise, identity, encryption, de-duplication, matching, reveals later) is built and tested with fictional data only. The real UAE Fitness Centers file is used only as a structural reference through in-memory, aggregate profiling; no further copies of its contact values are made.

## Fitness-structure dataset
- Generator: `src/lib/synthetic/fitness.ts`, written by `scripts/synthetic/fitness-structure.mjs` (deterministic: `--rows`, `--seed`). Output: `e2e/fixtures/synthetic-fitness.csv` plus a manifest of the planted structures.
- Reproduces the **83 column headers** of the real export and the kinds of quirks found in profiling. No value is copied from the real file.
- Planted structures (seed 7, 240 rows): all 7 emirates and 22 areas with spelling variants (incl. Arabic); 6 chains with 3–6 branches each sharing a domain and socials (3 of them a central 600/800 number); 6 duplicate listings (same business, different IDs, name written differently, a few metres apart); 2 numbers shared by unrelated businesses; Arabic and bilingual names; upper-case names and legal suffixes; several categories per business, including the unmapped Business center and Children's camp; social links including non-profile links; WhatsApp numbers, group invites and short links without a number; Google-style opening hours with U+202F, split days, past-midnight and unreadable values; Excel-damaged CID, Owner ID and international phones; Google-sourced columns that get the "licence uncertain" class.
- Checked by `src/lib/normalize/synthetic.test.ts`: reserved domains only, fictional handles only, and every planted structure produces the expected result after import and Normalise (nothing merged).

## Contact values
| Kind | Values used | Why safe |
|---|---|---|
| Email, website | `example.com`, `example.net`, `example.org`, `*.example` | Reserved for documentation and testing ([RFC 2606](https://www.rfc-editor.org/rfc/rfc2606)) |
| International phones | US `+1 xxx 555 01xx`; UK `+44 7700 900xxx`, `+44 20 7946 0xxx` | Officially reserved fictional ranges (NANP 555-01xx; [Ofcom drama numbers](https://www.ofcom.org.uk/phones-and-broadband/phone-numbers/numbers-for-drama)), checked 2026-12-14 |
| UAE phones | `+971 5x 555 0xxx`, `+971 x 555 01xx`, `+971 600 555 01x`, `+971 800 555 01` | **No official UAE fictional range was found** (checked 2026-12-14). One fixed pattern is used so the UAE rules (mobile, landline, 600, 800) can be tested. They are never dialled or messaged: the platform has no calling or SMS feature, and synthetic sources can never be published to customers |
| Social handles | always `uaegtm.synthetic.*` / `uaegtm_synthetic_*` | Fictional, recognisable |

## Using it on staging
Register a data source with **Real or synthetic = Synthetic test data**, import the CSV, then use Data profiling → Normalise. Real sources are refused by the server (C-49).
