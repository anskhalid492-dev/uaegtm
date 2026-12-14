# Geographic reference sources (P3-D10)

Status: **Draft** research, 2026-12-14. Facts below come from the publishers' pages on that date; licence terms that a page doesn't show are marked as unknown and must be read (and, for commercial use, confirmed) before import. Nothing is imported until the founder uploads a file and records its licence in Admin → Geographic management.

The importer accepts CSV, GeoJSON (`features[].properties`) and ArcGIS JSON (`features[].attributes`), with columns for English/Arabic names, a code, coordinates and an optional parent (e.g. municipality), so new lists need no code changes.

| Emirate | Source | What it contains | Format / access | Licence & attribution | Updates |
|---|---|---|---|---|---|
| Dubai (recommended first) | Dubai Land Department "lookup areas", Dubai Pulse `dld_lkp_areas-open` — https://www.dubaipulse.gov.ae/data/dld-transactions/dld_lkp_areas-open | Communities: `area_id` (DLD code), `name_en`, `name_ar`, `municipality_number` (Dubai Municipality community number, 100–999) | CSV, ~0.02 MB. File: `lkp_areas.csv`, link https://www.dubaipulse.gov.ae/dataset/ffbae7e9-f18f-40ff-9ef2-5eac7bb3bd85/resource/9fd1b434-a1c3-4041-962d-e2108a19fa6b/download/lkp_areas.csv. The page asks you to request permission and accept terms | Licence "not specified" on the page; the terms you accept apply. Dubai Municipality's open-data page says the source must be mentioned | Monthly on the platform; last updated 03 Oct 2025 |
| Dubai (alternative) | Dubai Municipality communities, Dubai Pulse `dm_community-open` — https://www.dubaipulse.gov.ae/data/dm-location/dm_community-open | Community name EN/AR, community number, boundaries | **KML only** (1.8 MB), permission request | Licence "notspecified" | Last updated 20 Jun 2021 |
| Abu Dhabi | AD-SDI open data, layer "ADR Districts" (UDM_ADR_DISTRICT, Department of Municipal Affairs) — https://arcgis.sdi.abudhabi.ae/agspublish/rest/services/OpenData/ADSDI_OpenData/MapServer/818 | District `ENGLISH_NAME`, `ARABIC_NAME`, municipality `MUN_NAME_EN` / `MUN_NAME_AR` | ArcGIS REST: JSON / GeoJSON, up to 2,000 records per request. Download via the layer's Query page (Where `1=1`, Out fields `*`, Return geometry false, Format JSON); not tested from our side | Not listed on the service page: confirm with the publisher before commercial use | Unknown |
| Ajman | Ajman Data portal "Ajman area" — https://data.ajman.ae/explore/dataset/ajman-area/ | Areas of Ajman (fields not visible without sign-in) | Sign-in required to see/download | Not stated on the page | Unknown |
| Sharjah, Ras Al Khaimah, Fujairah, Umm Al Quwain | No official downloadable list found yet | The national geospatial catalogue (FGIC) defines district boundaries with English/Arabic names, but no public download was found | — | — | — |

**Not recommended without legal review:** OpenStreetMap-derived lists cover every emirate, but their licence (ODbL) has share-alike terms that may apply to a commercial database built on them.

**Next step:** download the Dubai `lkp_areas.csv` (request access on the page first if asked), upload it on Admin → Geographic management → Import a reference list (Type: Community; code column `municipality_number`), then re-run checks on the Fitness Centers dataset.
