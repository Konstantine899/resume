#!/usr/bin/env node
/**
 * Token Audit — fails on hardcoded colors/spacing/radius/shadow in shared/ui components
 * Usage: node scripts/audit-tokens.mjs
 */

import { readFileSync, readdirSync } from 'node:fs';
import { extname, join } from 'node:path';

const UI_ROOT = 'src/shared/ui';
const EXCLUDE_FILES = ['_theme-tokens.scss'];
const FORBIDDEN_PATTERNS = [
  { pattern: /rgb\(/g, name: 'rgb()' },
  { pattern: /rgba\(/g, name: 'rgba()' },
  { pattern: /#[0-9a-fA-F]{3,8}\b/g, name: 'hex color' },
  { pattern: /(?<!var\(--)(\d+(\.\d+)?)(px|rem|em)\b/g, name: 'hardcoded length' }, // px/rem/em without var()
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

function audit() {
  const files = walk(UI_ROOT);
  let violations = 0;

  for (const file of files) {
    const content = readFileSync(file, 'utf-8');
    const lines = content.split('\n');

    lines.forEach((line, i) => {
      for (const { pattern, name } of FORBIDDEN_PATTERNS) {
        let match;
        while ((match = pattern.exec(line)) !== null) {
          // Skip if it's inside a CSS variable definition (var(--...))
          const beforeMatch = line.substring(0, match.index);
          if (beforeMatch.includes('var(--')) continue;

          console.error(`❌ ${file}:${i + 1} — forbidden ${name}: ${match[0]}`);
          console.error(`   ${line.trim()}`);
          violations++;
        }
      }
    });
  }

  if (violations > 0) {
    console.error(`\n🛑 Token Audit FAILED: ${violations} violation(s) found`);
    process.exit(1);
  } else {
    console.log('✅ Token Audit PASSED: no hardcoded values in shared/ui');
    process.exit(0);
  }
}

audit();
