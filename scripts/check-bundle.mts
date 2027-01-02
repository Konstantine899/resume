// ============================================
// Bundle Size Check — reads performance-budget.json
// ============================================

import { readFileSync, existsSync } from 'node:fs';
import { readdirSync } from 'node:fs';
import { statSync } from 'node:fs';
import { join } from 'node:path';
import {
  evaluateBundle,
  measureGzipSize,
  shouldMeasureFile,
  type BudgetConfig,
  type MeasuredFile,
} from './bundle-budget.mts';

const ROOT = process.cwd();
const DIST = join(ROOT, process.argv[2] || 'public');
const BUDGET_FILE = join(ROOT, 'performance-budget.json');

if (!existsSync(BUDGET_FILE)) {
  console.error(`✗ Budget file not found: ${BUDGET_FILE}`);
  process.exit(1);
}

const budget = JSON.parse(readFileSync(BUDGET_FILE, 'utf8')) as BudgetConfig;

if (!existsSync(DIST)) {
  console.error(`✗ dist not found: ${DIST}. Run build first.`);
  process.exit(1);
}

function walk(dir, out = []) {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      walk(full, out);
    } else if (shouldMeasureFile(entry)) {
      // Everything except HTML documents: index.html is the entry shell and
      // stats.html is the optional analyze report (`--mode analyze` or
      // ANALYZE=true/1) — neither is a runtime asset. .js/.css keep their own
      // checks below; every other file (webp,
      // svg, png, …) is counted as a binary asset against assets.maxSize
      // (issue #298: this category was never measured before).
      out.push(full);
    }
  }
  return out;
}

const files = walk(DIST);
const measured: MeasuredFile[] = files.map((file) => {
  const data = readFileSync(file);
  const isJs = file.endsWith('.js');
  return {
    name: file.replace(DIST, 'dist').replace(/\\/g, '/'),
    path: file,
    size: data.length,
    gzipSize: isJs ? measureGzipSize(data) : 0,
  };
});

const jsFiles = measured.filter((f) => f.path.endsWith('.js'));

if (jsFiles.length === 0) {
  console.error(`✗ No JS files found in ${DIST}. Run build first.`);
  process.exit(1);
}

const evaluation = evaluateBundle(measured, budget);
const { budgets } = budget;
const limit = budgets.total.maxSize;
const gzipLimit = budgets.total.maxSizeGzip;
const assetLimit = budgets.assets.maxSize;

console.log(
  `Bundle check — ${files.length} files, JS total ${(evaluation.jsTotalSize / 1024).toFixed(1)} KiB raw / ` +
    `${(evaluation.jsTotalGzipSize / 1024).toFixed(1)} KiB gzip`
);
console.log(
  `Budget total: ${(limit / 1024).toFixed(1)} KiB raw / ${(gzipLimit / 1024).toFixed(1)} KiB gzip`
);
console.log(
  `Binary assets — ${evaluation.binaryFileCount} files, ${(evaluation.binaryTotalSize / 1024).toFixed(1)} KiB ` +
    `(cap ${(assetLimit / 1024).toFixed(1)} KiB)\n`
);

if (evaluation.failures.length > 0) {
  console.error('Budget violations:');
  for (const f of evaluation.failures) console.error(f);
  process.exit(1);
}

console.log('✓ Bundle size within budget');
