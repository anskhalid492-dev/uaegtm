// Local-only, read-only profiling of a real source file (never runs in CI: needs UAEGTM_REAL_FILE).
// Prints aggregate results only: counts, area and category texts, column names. No contact values.
import { readFileSync, writeFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { importCsvForTest } from "@/lib/imports/testkit.testutil";
import { listReview, runChecks } from "./review";

const FILE = process.env.UAEGTM_REAL_FILE;

describe.skipIf(!FILE)("real dataset (local, aggregates only)", () => {
  it("runs the Phase 3.0 checks", async () => {
    const { core, intake, sourceId } = await importCsvForTest(readFileSync(FILE!, "utf8"), { name: "UAE Fitness Centers & Gyms Database" });
    const r = await runChecks(core, intake, sourceId, { email: "local" });
    if (!r.ok) throw new Error(r.error);
    const items = await listReview(core, { sourceId, status: "open" }, 5000);
    const byKind: Record<string, number> = {};
    for (const i of items) byKind[`${i.kind}${i.recordKey ? " (record)" : " (dataset)"}`] = (byKind[`${i.kind}${i.recordKey ? " (record)" : " (dataset)"}`] ?? 0) + 1;
    const out = {
      summary: { ...r.summary, areas: r.summary.areas },
      byKind,
      unmappedTerms: items.filter((i) => i.kind === "unmapped_category" && !i.recordKey).map((i) => i.value),
      recordCategoryReview: items.filter((i) => i.kind === "unmapped_category" && i.recordKey).map((i) => i.value),
      damaged: items.filter((i) => i.kind === "damaged_value").map((i) => [i.field, i.detail?.count]),
      invalid: items.filter((i) => i.kind === "invalid_format").map((i) => [i.field, i.detail?.count]),
      groups: items.filter((i) => i.kind === "branch_candidate" || i.kind === "duplicate_candidate").map((i) => [i.kind, i.field, (i.detail?.records as unknown[]).length]),
      personal: items.filter((i) => i.kind === "personal_field").map((i) => i.field),
      restricted: items.filter((i) => i.kind === "restricted_field").length,
      pendingColumns: ((items.find((i) => i.field === "(source usage permission)")?.detail?.columns as unknown[]) ?? []).length,
    };
    if (process.env.UAEGTM_REAL_OUT) writeFileSync(process.env.UAEGTM_REAL_OUT, JSON.stringify(out, null, 1));
    expect(r.summary.records).toBeGreaterThan(0);
  });
});
