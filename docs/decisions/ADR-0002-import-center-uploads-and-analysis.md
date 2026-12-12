# ADR-0002: Import Center uploads, analysis and mapping

Status: **Confirmed** (founder, 2026-12-12) · Decision C-31

## Context
Imports are up to ~1M rows per source, in CSV and Excel. On the Workers Free plan a request gets about 10 ms of CPU, far too little to parse a large file on the server. The founder's sample Excel file carried ~150,000 formatted but empty rows; the sample CSV had numbers already damaged by Excel (scientific notation).

## Decision
1. **Uploads:** the browser sends files in 10 MiB parts to an admin-only API that streams each part into **private** R2 (multipart upload). Each part's exact size is checked; completion checks every part and the stored size. Up to 3 parts in parallel, each retried 3 times with backoff; interrupted uploads resume (only missing parts are sent); cancel aborts the upload or deletes the stored file. Limits: **1 GB per CSV, 100 MB per XLSX**, 20 files per job.
2. **Excel:** converted to CSV **in the browser** (Web Worker) by our own small reader built on `fflate`. SheetJS's official build couldn't be installed from this workspace and the npm copy has known vulnerabilities. Two streaming passes find the real data area, then write CSV. The original XLSX and the converted CSV are both stored; the server only ever needs to read CSV.
3. **Analysis:** in the browser (Web Worker) with our own streaming CSV parser. Bytes are decoded with one streaming `TextDecoder`, so multi-byte (e.g. Arabic) characters split across chunks are never mis-reported as invalid. Only **aggregates** are stored (counts, inferred types, fill rates, issues); example values stay in the browser tab. The server validates the analysis shape and consistency.
4. **Mapping:** against a **versioned field catalogue** (v1, built from the sample files) because the B2B/local schemas wait for profiling (1B.4). Every column gets an explicit action: map, keep as extra field (default), or ignore. Each field takes at most one column. Templates are keyed by header text and versioned.

## Consequences
- The browser's analysis is for review and mapping only. The real import (1B.4) re-reads the stored original from R2 on the server and doesn't trust browser numbers.
- **Server-side processing in 1B.4 needs Workers Paid** (CPU limits), as already planned (C-23).
- Very large workbooks are limited by browser memory; the page tells the admin to save as CSV in Excel instead.
- The SHA-256 is computed by the browser; 1B.4 can re-verify it on the server.

## Verified (2026-12-12, local Worker + Chrome)
Founder's CSV: 34 rows × 83 columns, scientific-notation damage flagged. Founder's XLSX: 70 rows × 26 columns, garbled text flagged, empty formatted rows dropped. A 25 MB CSV with Arabic text: 3 parts, 273,688 rows, no false encoding errors. Stored objects are byte-identical to the originals; cancelling deleted stored files.
