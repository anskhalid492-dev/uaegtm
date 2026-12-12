# Sample data profile: 2026-12-12

Status: factual record. Profiled every row with code; no personal data is reproduced here.

## File A: `United_Arab_Emirates__UAE_1.50_Lac_Updated.xlsx` (B2B: people + companies)

**Size vs content:** the sheet's range is 150,776 rows, but **only 70 rows contain data**. The other ~150,700 are empty, formatted cells (that's why the file is 10 MB). Treat it as a 70-record sample.

**Columns (26):** First Name, Last Name, Title, Company, Company Name for Emails, Email, Email Status, # Employees, Industry, Keywords, Person Linkedin Url, Website, Company Linkedin Url, Facebook Url, Twitter Url, City, State, Country, Company Address, Company City, Company State, Company Country, Company Phone, SEO Description, Technologies, Annual Revenue.

| Finding | Detail |
|---|---|
| Completeness | Name, title, company, email, person + company LinkedIn, website: 100%. Technologies 96%, Industry 99%, Company Phone 81%, Annual Revenue 64%. Person City/State only 6% |
| Email Status | 70/70 `Verified`. This is the **originating tool's** label, not a UAEGTM verification |
| Emails | 63/70 on the company's website domain; 0 free-mail |
| Geography | Person Country = UAE for all 70. **Company HQ country = UAE for only 35**; the rest are US, UK, CH, DE, IN… (multinationals with UAE staff) |
| Seniority | Titles: "Director" 26, "Head" 18, "Partner" 10, CEO/Founder/Chief a few, so mostly senior |
| Phones | Mixed formats; 26/57 start with +971; many stored as text with a leading `'` |
| Encoding | Mojibake in some values (e.g. `Ã¼` instead of `ü`), from a past encoding conversion |
| Duplicates | 0 duplicate emails / LinkedIn URLs; 2 repeated companies (expected: several people per company) |
| Lists in cells | Technologies and Keywords are comma-separated lists |

**Provenance flag:** the column set and naming (`Company Name for Emails`, `Email Status`, `# Employees`, `Person Linkedin Url`, `SEO Description`, `Technologies`, `Annual Revenue`) matches **Apollo.io's contact export format**. If this data came from Apollo exports, resale rights depend on Apollo's terms/contract, and B2B data vendors generally restrict resale by default. **Must be resolved before any of it is published** (C-09).

### Schema implications (B2B)
- Separate **person location** from **company HQ** and add a **company UAE presence** concept (offices/branches).
- Person ↔ company is many-to-one now; model employment history later.
- Technologies and keywords → normalized tag tables.
- Store the source's verification status as `source_email_status` with source + date, separate from our own verification.
- Phones: strip `'`, parse to E.164, keep the raw value.

## File B: `UAE_fitness_centers.csv` (Local Business)

**Size vs content:** 4,107 lines, but **only 34 rows contain data** (the rest are blank). UTF-8, no BOM.

**Columns (83):** identity (Name, Place ID, CID, KGMID, Google Feature ID), address (Full/Street Address, Neighborhood, Municipality, State, Country, Lat/Lng, Timezone), contact (Phone, Phone Type, Is Mobile, Email 1/2, All Emails, website phones), web (Website, Domain, About/Contact/Team pages, Meta Description, GTM ID), social (Facebook, Instagram, LinkedIn, X, YouTube, TikTok, Pinterest, WhatsApp, Snapchat…), Google listing data (Category, Second Category, All Categories, Google Category IDs, Claimed, Average Rating, Reviews Count, Review URL, Business Status, Open Now, Hours + per-day hours, GMB URL, Logo/Main Photo/Photos URLs, Owner Name/ID), flags (Has Website/Phone/Hours/Reviews).

| Finding | Detail |
|---|---|
| Coverage | All 34 in Dubai, one small area (Bur Dubai / Al Fahidi / Karama / Mankhool) |
| Categories | Gym 26, Fitness center 6, plus 2 mis-categorised (Medical Center, Education center) |
| Contact | Phone 100% (29 mobile, 4 landline, 1 toll-free); website 62%; email 29% |
| Listing | 34/34 claimed and operational; rating 4.0–5.0 (median 4.75); median 127 reviews |
| **Excel damage** | Numbers saved in scientific notation, which loses digits irreversibly: CID 34/34, Owner ID 34/34, International Phone 30/34, website phones 12/24. `Phone` and `Phone URI` are intact |
| Mixed language | At least one neighbourhood value in Arabic (`بر دبي`) |
| Duplicates | 0 duplicate Place IDs; 1 shared phone |

**Provenance flag:** Place ID, CID, KGMID, GMB URL, Google review URLs and `googleusercontent` photo URLs show the data is **extracted from Google Maps/Business Profiles**. Google's Maps Platform terms allow storing **place IDs** indefinitely but restrict caching other Places content, and treat persisting place data outside the user session as scraping. Ratings, reviews, photos and hours are Google content. **Must be resolved before publishing** (C-09).

### Schema implications (Local)
- `establishments` + `establishment_categories` (multi) + structured opening hours + geo point → emirate/area.
- Contact channels as rows (phone/email/social, with type and source), not 20 columns.
- Keep external IDs in an `external_ids` table (source, id), so Place ID is just a reference.
- Website-derived signals (has website, GTM/pixel present, socials present) are the raw material for **Opportunity Finder**.
- Imports must read IDs/phones **as text**, never through Excel.

## Overall
- Samples are big enough to show the structure but far too small for benchmarks (C-07): staging needs full-size files.
- Both files contain export artefacts (blank rows, Excel number damage, encoding issues), so the Import Center needs validation and repair steps.
