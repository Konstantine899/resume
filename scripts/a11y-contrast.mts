#!/usr/bin/env node
/**
 * Accessibility Contrast Audit — verifies WCAG AA contrast ratios from theme tokens.
 * Usage: node scripts/a11y-contrast.mts
 * Fails on missing or unresolvable tokens (no silent skip).
 */

import { existsSync, readFileSync } from 'node:fs';

const TOKEN_FILE = 'src/app/styles/globals/_theme.scss';

const PAIRS = [
  { fg: '--color-text', bg: '--color-surface-primary', size: 'normal' },
  { fg: '--color-text-secondary', bg: '--color-surface-primary', size: 'normal' },
  { fg: '--color-text-tertiary', bg: '--color-surface-primary', size: 'normal' },
  { fg: '--color-text', bg: '--color-surface-elevated', size: 'normal' },
  { fg: '--color-text-inverse', bg: '--color-accent', size: 'normal' },
  { fg: '--color-text-inverse', bg: '--color-accent', size: 'large' },
  { fg: '--color-code-number', bg: '--color-surface', size: 'normal' },
  { fg: '--color-code-number', bg: '--color-surface-alt', size: 'normal' },
];

function hexToRgb(hex) {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  const value = parseInt(full, 16);
  if (!Number.isFinite(value)) return null;
  return { r: (value >> 16) & 255, g: (value >> 8) & 255, b: value & 255 };
}

function luminance(rgb) {
  const srgb = [rgb.r, rgb.g, rgb.b].map((c) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * srgb[0] + 0.7152 * srgb[1] + 0.0722 * srgb[2];
}

function contrastRatio(fg, bg) {
  const l1 = luminance(fg);
  const l2 = luminance(bg);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

function parseThemeBlocks(text) {
  const blocks = {};
  const blockRe = /(:root|\[data-theme=['"]([^'"]+)['"]\])\s*\{([^}]*)\}/g;
  let block;
  while ((block = blockRe.exec(text)) !== null) {
    const name = block[2] || 'root';
    const tokens = {};
    const tokenRe = /--([a-zA-Z0-9-]+):\s*([^;]+);/g;
    let token;
    while ((token = tokenRe.exec(block[3])) !== null) {
      tokens[`--${token[1]}`] = token[2].trim();
    }
    blocks[name] = { ...(blocks[name] || {}), ...tokens };
  }
  return blocks;
}

function resolveColor(value, tokens, seen = new Set()) {
  if (!value) return null;

  const varMatch = /^var\(\s*--([^,)\s]+)\s*(?:,\s*([^)]+))?\)$/.exec(value);
  if (varMatch) {
    const name = `--${varMatch[1]}`;
    if (seen.has(name)) return null;
    const next = tokens[name] ?? varMatch[2];
    return resolveColor(next, tokens, new Set([...seen, name]));
  }

  const rgbMatch = /^rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)(?:\s*\/\s*[\d.]+)?\s*\)$/.exec(value);
  if (rgbMatch) return { r: +rgbMatch[1], g: +rgbMatch[2], b: +rgbMatch[3] };

  if (value.startsWith('#')) return hexToRgb(value);

  return null;
}

function main() {
  if (!existsSync(TOKEN_FILE)) {
    console.error(`🛑 Token file not found: ${TOKEN_FILE}`);
    process.exit(1);
  }

  const blocks = parseThemeBlocks(readFileSync(TOKEN_FILE, 'utf-8')) as Record<string, any>;
  const root = blocks.root || {};
  const themes = [
    { name: 'light', tokens: { ...root, ...(blocks.light || {}) } },
    { name: 'dark', tokens: { ...root, ...(blocks.dark || {}) } },
  ];

  let violations = 0;

  for (const theme of themes) {
    for (const pair of PAIRS) {
      const fgToken = theme.tokens[pair.fg];
      const bgToken = theme.tokens[pair.bg];

      if (!fgToken || !bgToken) {
        console.error(`🛑 Missing token in ${theme.name}: ${pair.fg} or ${pair.bg}`);
        violations++;
        continue;
      }

      const fg = resolveColor(fgToken, theme.tokens);
      const bg = resolveColor(bgToken, theme.tokens);

      if (!fg || !bg) {
        console.error(
          `🛑 Could not resolve in ${theme.name}: ${pair.fg}=${fgToken}, ${pair.bg}=${bgToken}`
        );
        violations++;
        continue;
      }

      const ratio = contrastRatio(fg, bg);
      const required = pair.size === 'large' ? 3 : 4.5;
      const passed = ratio >= required;
      console.log(
        `${passed ? '✅' : '❌'} ${theme.name} ${pair.size}: ${pair.fg} on ${pair.bg} = ${ratio.toFixed(2)}:1 (need ${required}:1)`
      );
      if (!passed) violations++;
    }
  }

  if (violations > 0) {
    console.error(`\n🛑 Contrast Audit FAILED: ${violations} violation(s)`);
    process.exit(1);
  }

  console.log('\n✅ Contrast Audit PASSED: all pairs meet WCAG AA');
  process.exit(0);
}

main();
