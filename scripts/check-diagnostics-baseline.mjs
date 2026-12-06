#!/usr/bin/env node
/**
 * Diagnostics baseline gate.
 *
 * `check:tokens` and the SCSS unused-code analyzer stay diagnostic/reporting
 * tools. This script prevents REGRESSIONS: every violation present when the
 * baseline was recorded is grandfathered; a new violation fails the build.
 * Keys omit line numbers, so moving code around does not create false alarms.
 *
 * Usage:
 *   node scripts/check-diagnostics-baseline.mjs              # CI gate
 *   node scripts/check-diagnostics-baseline.mjs --write-baseline
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { globby } from 'globby';

import { collectTokenViolations } from './audit-tokens.mjs';
import { analyzeScss, formatFindings } from './analyze-scss.mjs';

const BASELINE_FILE = resolve('config/diagnostics-baseline.json');
const IGNORE = ['**/node_modules/**', '**/dist/**'];

const tokenKey = (v) => `token|${v.file}|${v.name}|${v.match}`;
const scssKey = (f) => `scss|${f.type}|${f.file}|${f.name}`;

async function collectScssFindings() {
  const paths = await globby('src/**/*.scss', { ignore: IGNORE });
  const usagePaths = await globby(
    [
      'src/**/*.{ts,tsx,js,jsx,mjs,html,css}',
      '.storybook/**/*.{ts,tsx,js,jsx,mjs}',
      'index.html',
    ],
    { ignore: IGNORE }
  );
  const readAll = (list) =>
    Promise.all(
      list.sort().map(async (file) => ({
        file: file.replaceAll('\\', '/'),
        content: readFileSync(file, 'utf-8'),
      }))
    );
  return analyzeScss(await readAll(paths), await readAll(usagePaths));
}

function writeBaseline(tokens, scss) {
  const payload = {
    version: 1,
    generated: new Date().toISOString().slice(0, 10),
    note: 'Grandfathered diagnostics. New violations fail CI; removed ones are informational.',
    tokens: [...new Set(tokens.map(tokenKey))].sort(),
    scssUnused: [...new Set(scss.map(scssKey))].sort(),
  };
  writeFileSync(BASELINE_FILE, `${JSON.stringify(payload, null, 2)}\n`);
  console.log(
    `baseline written: ${payload.tokens.length} token entries, ${payload.scssUnused.length} scss entries -> config/diagnostics-baseline.json`
  );
}

async function main() {
  const tokens = collectTokenViolations();
  const scss = await collectScssFindings();

  if (process.argv.includes('--write-baseline')) {
    writeBaseline(tokens, scss);
    return;
  }

  if (!existsSync(BASELINE_FILE)) {
    console.error(`baseline missing: ${BASELINE_FILE}`);
    console.error('Run: node scripts/check-diagnostics-baseline.mjs --write-baseline');
    process.exitCode = 1;
    return;
  }

  const baseline = JSON.parse(readFileSync(BASELINE_FILE, 'utf8'));
  const knownTokens = new Set(baseline.tokens ?? []);
  const knownScss = new Set(baseline.scssUnused ?? []);
  const newTokens = tokens.filter((v) => !knownTokens.has(tokenKey(v)));
  const newScss = scss.filter((v) => !knownScss.has(scssKey(v)));
  const resolvedTokens = [...knownTokens].filter(
    (key) => !tokens.some((v) => tokenKey(v) === key)
  ).length;
  const resolvedScss = [...knownScss].filter(
    (key) => !scss.some((v) => scssKey(v) === key)
  ).length;

  console.log(
    `diagnostics baseline: tokens ${tokens.length} current / ${knownTokens.size} known, ` +
      `scss ${scss.length} current / ${knownScss.size} known`
  );
  if (resolvedTokens || resolvedScss) {
    console.log(
      `note: ${resolvedTokens} token + ${resolvedScss} scss baseline entries no longer present (regenerate to prune)`
    );
  }
  for (const v of newTokens) console.error(`NEW token violation: ${v.file}:${v.line} ${v.name} ${v.match}`);
  for (const line of formatFindings(newScss)) console.error(`NEW scss finding: ${line}`);

  if (newTokens.length || newScss.length) {
    console.error(
      `diagnostics baseline FAIL: ${newTokens.length} new token, ${newScss.length} new scss violation(s)`
    );
    process.exitCode = 1;
    return;
  }
  console.log('diagnostics baseline OK: no new violations');
}

const isMain =
  process.argv[1] !== undefined && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}
