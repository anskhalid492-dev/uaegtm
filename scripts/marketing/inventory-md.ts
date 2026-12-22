// Writes docs/marketing/content-inventory.md from src/lib/marketing/inventory.ts (C-103).
// Run: node --experimental-strip-types scripts/marketing/inventory-md.ts
import { writeFileSync } from "node:fs";
import { INVENTORY } from "../../src/lib/marketing/inventory.ts";

const out = [
  "# Content inventory",
  "",
  "**Status:** Proposed (C-103, 2026-12-22). Generated from `src/lib/marketing/inventory.ts`; edit there, then rerun `node --experimental-strip-types scripts/marketing/inventory-md.ts`.",
  "",
  "Voice: a sharp UAE go-to-market operator. Sales-floor language, real prospecting problems, UAE context, short sentences. Every claim is something the product does today. `planned` pages aren't built yet.",
  "",
];
let group = "";
for (const p of INVENTORY) {
  if (p.group !== group) out.push(`## ${(group = p.group)} pages`, "");
  out.push(
    `### ${p.h1}`,
    "",
    `\`${p.path}\` · ${p.status} · search intent: *${p.keyword}*`,
    "",
    `- **Tagline:** ${p.tagline}`,
    `- **Supporting copy:** ${p.body}`,
    `- **CTA:** ${p.cta}`,
    `- **SEO title** (${p.seoTitle.length}): ${p.seoTitle}`,
    `- **Meta description** (${p.meta.length}): ${p.meta}`,
    "",
  );
}
writeFileSync(new URL("../../docs/marketing/content-inventory.md", import.meta.url), out.join("\n"));
console.log(`${INVENTORY.length} pages`);
