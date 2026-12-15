#!/usr/bin/env node
// Writes the synthetic Local Business dataset (C-49). The generator itself is
// src/lib/synthetic/fitness.ts (also used by the Phase 3.2 benchmark inside the Worker); read its header.
//
//   node scripts/synthetic/fitness-structure.mjs [--rows 240] [--seed 7] [--out e2e/fixtures/synthetic-fitness.csv]
//
// Node 22.18+ runs the TypeScript module directly (type stripping).

import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { generateFitness } from "../../src/lib/synthetic/fitness.ts";

const arg = (k, d) => {
  const i = process.argv.indexOf(`--${k}`);
  return i > 0 ? process.argv[i + 1] : d;
};
const rows = Number(arg("rows", 240));
const seed = Number(arg("seed", 7));
const out = arg("out", "e2e/fixtures/synthetic-fitness.csv");

const { csv, manifest } = generateFitness({ rows, seed });
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, csv);
writeFileSync(out.replace(/\.csv$/, ".manifest.json"), JSON.stringify(manifest, null, 2) + "\n");
console.log(`Wrote ${manifest.rows} synthetic rows to ${out}`);
