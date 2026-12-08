#!/usr/bin/env node
// Runs the CiteSignal scanner once across the fixed study sample and writes the
// raw dataset that the data-study page is generated from.
//
// The scanner logic is imported from src/services/scanner.ts, so the study
// measures exactly what the product measures — no separate reimplementation.
//
// Run with: node --experimental-strip-types scripts/run-data-study.mjs
// Output:   data/<studyId>.json

import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { scanWebsite } from '../src/services/scanner.ts';

const CONCURRENCY = 6;
const PER_SITE_TIMEOUT_MS = 20_000;

const sample = JSON.parse(readFileSync('scripts/data-study/sample.json', 'utf8'));

const targets = [];
for (const [industry, domains] of Object.entries(sample.industries)) {
  for (const domain of domains) targets.push({ domain, industry });
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function scanOne({ domain, industry }) {
  const started = Date.now();
  try {
    const result = await Promise.race([
      scanWebsite(domain),
      sleep(PER_SITE_TIMEOUT_MS).then(() => {
        throw new Error('timeout');
      }),
    ]);

    return {
      domain,
      industry,
      ok: Boolean(result.signals.fetchedLive),
      fetchedLive: Boolean(result.signals.fetchedLive),
      geoScore: result.geoScore,
      scoreBreakdown: result.scoreBreakdown,
      crawlerStatus: result.crawlerStatus,
      hasJsonLd: result.signals.hasJsonLd,
      schemaTypes: result.signals.schemaTypes,
      hasOpenGraph: result.signals.hasOpenGraph,
      wordCount: result.signals.wordCount,
      durationMs: Date.now() - started,
    };
  } catch (err) {
    return {
      domain,
      industry,
      ok: false,
      fetchedLive: false,
      error: err instanceof Error ? err.message : String(err),
      durationMs: Date.now() - started,
    };
  }
}

const results = [];
let cursor = 0;
let done = 0;

async function worker() {
  while (cursor < targets.length) {
    const target = targets[cursor++];
    const record = await scanOne(target);
    results.push(record);
    done += 1;
    if (done % 10 === 0 || done === targets.length) {
      const failed = results.filter((r) => !r.ok).length;
      process.stdout.write(`  ${done}/${targets.length} scanned (${failed} unreachable)\n`);
    }
    await sleep(250);
  }
}

console.log(`Scanning ${targets.length} domains across ${Object.keys(sample.industries).length} industries...`);
const startedAt = new Date().toISOString();

await Promise.all(Array.from({ length: CONCURRENCY }, worker));

// Keep the sample order stable in the file, not the completion order.
const order = new Map(targets.map((t, i) => [`${t.industry}:${t.domain}`, i]));
results.sort((a, b) => order.get(`${a.industry}:${a.domain}`) - order.get(`${b.industry}:${b.domain}`));

const payload = {
  studyId: sample.studyId,
  label: sample.label,
  engine: 'CiteSignal scanner v2 (https://cite-signal.com)',
  scannerNote:
    'One plain HTTP GET of each homepage plus its robots.txt, no JavaScript execution, no rendering, single pass per domain.',
  startedAt,
  finishedAt: new Date().toISOString(),
  sampleSize: targets.length,
  results,
};

mkdirSync('data', { recursive: true });
const out = `data/${sample.studyId}.json`;
writeFileSync(out, `${JSON.stringify(payload, null, 2)}\n`);

const reachable = results.filter((r) => r.ok).length;
console.log(`\nWrote ${out}`);
console.log(`${reachable} of ${targets.length} domains responded with readable HTML (${targets.length - reachable} excluded).`);
