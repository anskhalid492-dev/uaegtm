// Writes the Help Center seed migrations from content/help (see content.ts).
// Run: npx jiti scripts/help/seed-sql.ts (from the repo root)
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { BATCHES, batchSql } from "../../src/lib/help/seed-content";

for (const b of BATCHES) {
  writeFileSync(join(process.cwd(), "migrations/core", b.file), batchSql(b));
  console.log("wrote", b.file);
}
