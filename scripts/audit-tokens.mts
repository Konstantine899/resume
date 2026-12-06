#!/usr/bin/env node
/**
 * Token Audit — fails on hardcoded colors/spacing/radius/shadow in shared/ui components
 * Usage: node scripts/audit-tokens.mts
 */
import { readFileSync, readdirSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const UI_ROOT = 'src/shared/ui';
const EXCLUDE_FILES = ['_theme-tokens.scss'];

// Fresh regex objects per call: /g carries lastIndex, so reusing a module-level
// pattern would make the baseline collector and the CLI disagree.
const forbiddenPatterns = () => [
  { pattern: /rgb\(/g, name: 'rgb()' },
  { pattern: /rgba\(/g, name: 'rgba()' },
  { pattern: /#[0-9a-fA-F]{3,8}\b/g, name: 'hex color' },
  { pattern: /(?<!var\(--)(\d+(\.\d+)?)(px|rem|em)\b/g, name: 'hardcoded length' },
];

function walk(dir) {
  const files = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...walk(full));
    } else if (extname(entry.name) === '.scss' && !EXCLUDE_FILES.includes(entry.name)) {
      files.push(full);
    }
  }
  return files;
}

/** @returns {Array<{file: string, line: number, name: string, match: string, text: string}>} */
export function collectTokenViolations() {
  const violations = [];
  for (const file of walk(UI_ROOT)) {
    const lines = readFileSync(file, 'utf-8').split('\n');
    lines.forEach((line, i) => {
      for (const { pattern, name } of forbiddenPatterns()) {
        let match;
        while ((match = pattern.exec(line)) !== null) {
          if (line.substring(0, match.index).includes('var(--')) continue;
          violations.push({
            file: file.replaceAll('\\', '/'),
            line: i + 1,
            name,
            match: match[0],
            text: line.trim(),
          });
        }
      }
    });
  }
  return violations;
}

export const formatTokenViolation = (v) =>
  `❌ ${v.file}:${v.line} — forbidden ${v.name}: ${v.match}`;

function audit() {
  const violations = collectTokenViolations();
  for (const v of violations) {
    console.error(formatTokenViolation(v));
    console.error(`   ${v.text}`);
  }
  if (violations.length > 0) {
    console.error(`\n🛑 Token Audit FAILED: ${violations.length} violation(s) found`);
    process.exit(1);
  } else {
    console.log('✅ Token Audit PASSED: no hardcoded values in shared/ui');
    process.exit(0);
  }
}

const isMain =
  process.argv[1] !== undefined && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) audit();
