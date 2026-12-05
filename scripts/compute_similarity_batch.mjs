#!/usr/bin/env node
/**
 * Step 3: Batch Similarity & Archetype Computation (runs nightly or on-demand)
 * Uses the exact TypeScript engine (`apps/radar/src/engine/similarity.ts`) via esbuild
 * to guarantee 100% parity between batch and live delta calculations.
 */
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const RADAR_DIR = path.join(ROOT, "apps", "radar");
const SIM_TS = path.join(RADAR_DIR, "src", "engine", "similarity.ts");
const WATCHLIST_JSON = path.join(RADAR_DIR, "src", "data", "realWatchlist.json");
const OUT_CACHE = path.join(RADAR_DIR, "public", "similarityCache.json");
const TMP_MJS = path.join(ROOT, ".tmp_similarity_engine.mjs");

// 1. Bundle similarity.ts to a temporary ESM module
const esbuildBin = path.join(RADAR_DIR, "node_modules", ".bin", "esbuild");
execFileSync(esbuildBin, [
  SIM_TS,
  "--bundle",
  "--platform=node",
  "--format=esm",
  `--outfile=${TMP_MJS}`
], { stdio: "inherit" });

try {
  const sim = await import(TMP_MJS);
  const accounts = JSON.parse(fs.readFileSync(WATCHLIST_JSON, "utf-8"));
  const t0 = Date.now();

  const stats = sim.buildPortfolioScalingStats(accounts);
  const profiles = accounts.map((acc) => sim.extractAccountProfile(acc, stats));

  const cache = {};
  const archetypeCounts = {};

  for (let i = 0; i < accounts.length; i++) {
    const srcAcc = accounts[i];
    const srcProf = profiles[i];
    const archetype = srcProf.archetype;
    archetypeCounts[archetype.id] = (archetypeCounts[archetype.id] || 0) + 1;

    const scored = [];
    for (let j = 0; j < accounts.length; j++) {
      if (i === j) continue;
      const m = sim.computePairSimilarity(srcProf, profiles[j]);
      scored.push(m);
    }
    scored.sort((a, b) => b.rankingScore - a.rankingScore);
    cache[srcAcc.id] = {
      archetype,
      matches: scored.slice(0, 5)
    };
  }

  const elapsedMs = Date.now() - t0;
  const payload = {
    generatedAt: new Date().toISOString(),
    accountCount: accounts.length,
    elapsedMs,
    archetypeDistribution: archetypeCounts,
    byAccountId: cache
  };

  fs.writeFileSync(OUT_CACHE, JSON.stringify(payload));
  const sizeKb = (fs.statSync(OUT_CACHE).size / 1024).toFixed(1);
  console.log(
    `[similarity-batch] Computed ${accounts.length}x${accounts.length} matrix in ${elapsedMs}ms -> ${OUT_CACHE} (${sizeKb} KB)`
  );
  console.log("[similarity-batch] Archetype distribution:", archetypeCounts);
} finally {
  if (fs.existsSync(TMP_MJS)) fs.unlinkSync(TMP_MJS);
}
