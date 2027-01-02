// ============================================
// Bundle budget helpers — pure logic shared by
// scripts/check-bundle.mts and unit tests.
// ============================================

import { gzipSync } from 'node:zlib';

export type ChunkKind = 'vendor' | 'main' | 'chunk';

export interface ChunkBudget {
  maxSize: number;
  maxSizeGzip: number;
  description?: string;
}

export interface BudgetConfig {
  budgets: {
    chunks: Record<string, ChunkBudget>;
    total: { maxSize: number; maxSizeGzip: number; description?: string };
    assets: { maxSize: number; description?: string };
  };
  patterns: Record<string, string[]>;
}

export interface MeasuredFile {
  /** Display name used in reports (e.g. `dist/index.C7yER-R2.js`). */
  name: string;
  /** Real path; only its basename participates in chunk classification. */
  path: string;
  /** Raw byte size. */
  size: number;
  /** Gzip byte size (level 9) for JS files; 0 for non-JS files. */
  gzipSize: number;
}

export interface BudgetEvaluation {
  failures: string[];
  jsFileCount: number;
  jsTotalSize: number;
  jsTotalGzipSize: number;
  binaryFileCount: number;
  binaryTotalSize: number;
}

/**
 * Extract the Vite chunk name from a built JS file path.
 *
 * Vite emits `[name].[hash].js`, and chunk names may themselves contain dots
 * (e.g. `redux-toolkit.modern.DywO4YB4.js` → `redux-toolkit.modern`). Only
 * the extension and the trailing `.<hash>` segment are stripped; removing the
 * first dot would truncate multi-dot names and could misclassify a chunk as
 * `vendor`/`main`. Only the basename is considered so directory names in the
 * path cannot match.
 */
export function extractChunkName(filePath: string): string {
  const base = filePath.split(/[\\/]/).pop() ?? filePath;
  const withoutExt = base.endsWith('.js') ? base.slice(0, -3) : base;
  const lastDot = withoutExt.lastIndexOf('.');
  return lastDot === -1 ? withoutExt : withoutExt.slice(0, lastDot);
}

/**
 * Whether a built file should be measured at all. HTML documents
 * (`index.html` entry shell, `stats.html` analyze report) are not runtime
 * assets and are skipped by the bundle check.
 */
export function shouldMeasureFile(filePath: string): boolean {
  return !filePath.endsWith('.html');
}

/**
 * Classify a JS chunk by exact chunk-name membership in the budget patterns.
 * Exact matching prevents path directories or unrelated substrings (e.g.
 * `AdminMainPage`) from being misclassified as `main`/`vendor`.
 */
export function classifyChunkName(
  chunkName: string,
  patterns: Record<string, string[] | undefined> = {}
): ChunkKind {
  if (patterns.vendor?.includes(chunkName)) return 'vendor';
  if (patterns.main?.includes(chunkName)) return 'main';
  return 'chunk';
}

export function classifyJsFile(
  filePath: string,
  patterns: Record<string, string[] | undefined> = {}
): ChunkKind {
  return classifyChunkName(extractChunkName(filePath), patterns);
}

/** Gzip-compress data at level 9 and return the compressed byte length. */
export function measureGzipSize(data: Uint8Array | string): number {
  return gzipSync(data, { level: 9 }).length;
}

function kib(bytes: number): string {
  return (bytes / 1024).toFixed(1);
}

/**
 * Evaluate measured files against the budget: per-JS-chunk raw and gzip caps,
 * per-non-JS-file asset cap, JS total raw/gzip caps and binary assets total.
 * HTML files must already be excluded by the caller.
 */
export function evaluateBundle(files: MeasuredFile[], config: BudgetConfig): BudgetEvaluation {
  const { budgets, patterns } = config;
  const failures: string[] = [];
  let jsFileCount = 0;
  let jsTotalSize = 0;
  let jsTotalGzipSize = 0;
  let binaryFileCount = 0;
  let binaryTotalSize = 0;

  for (const file of files) {
    const isJs = file.path.endsWith('.js');
    if (isJs) {
      jsFileCount += 1;
      jsTotalSize += file.size;
      jsTotalGzipSize += file.gzipSize;

      const kind = classifyJsFile(file.path, patterns);
      const kindBudget = budgets.chunks[kind] ?? budgets.chunks.default;

      if (file.size > kindBudget.maxSize) {
        failures.push(
          `  ✗ ${file.name} (${kind}) raw = ${kib(file.size)} KiB > ${kib(kindBudget.maxSize)} KiB`
        );
      }
      if (file.gzipSize > kindBudget.maxSizeGzip) {
        failures.push(
          `  ✗ ${file.name} (${kind}) gzip = ${kib(file.gzipSize)} KiB > ${kib(kindBudget.maxSizeGzip)} KiB`
        );
      }
      continue;
    }

    if (file.size > budgets.assets.maxSize) {
      failures.push(
        `  ✗ ${file.name} (asset) = ${kib(file.size)} KiB > ${kib(budgets.assets.maxSize)} KiB`
      );
    }

    if (!file.path.endsWith('.css')) {
      binaryFileCount += 1;
      binaryTotalSize += file.size;
    }
  }

  if (jsTotalSize > budgets.total.maxSize) {
    failures.push(`  ✗ TOTAL raw = ${kib(jsTotalSize)} KiB > ${kib(budgets.total.maxSize)} KiB`);
  }
  if (jsTotalGzipSize > budgets.total.maxSizeGzip) {
    failures.push(
      `  ✗ TOTAL gzip = ${kib(jsTotalGzipSize)} KiB > ${kib(budgets.total.maxSizeGzip)} KiB`
    );
  }
  if (binaryTotalSize > budgets.assets.maxSize) {
    failures.push(
      `  ✗ ASSETS TOTAL = ${kib(binaryTotalSize)} KiB > ${kib(budgets.assets.maxSize)} KiB`
    );
  }

  return {
    failures,
    jsFileCount,
    jsTotalSize,
    jsTotalGzipSize,
    binaryFileCount,
    binaryTotalSize,
  };
}
