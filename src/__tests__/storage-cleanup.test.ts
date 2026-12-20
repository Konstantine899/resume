// ============================================================
// E2 §5 — global storage cleanup invariant
// ============================================================
//
// The server-backed cutovers (About/Contact/Projects/Skills/Jobs/
// Technologies) retired the legacy localStorage persistence layer. This
// source-level guard keeps it retired: production code must not
// re-introduce the old storage modules or read/write the legacy content
// keys, while the genuinely local, non-content preferences (language,
// theme, image root, About collapse state) remain allowed.
//
// Scan strategy (the t-key-existence.test.ts precedent): import.meta.glob
// with `?raw` returns file texts directly (no fs, Windows-safe). Test files,
// stories, fixtures and the jsdom setup are NOT production content, and
// comments are stripped before matching so documentation mentioning the
// removed modules never trips the guard.

import { describe, expect, it } from 'vitest';

// ---- Production source set ----

const isProductionSource = (globPath: string): boolean => {
  const path = globPath.replace(/\\/g, '/');
  if (path.endsWith('.d.ts')) return false;
  if (/\.(test|spec|stories)\.[tj]sx?$/.test(path)) return false;
  if (path.includes('/__tests__/')) return false;
  if (path.includes('/fixtures/') || path.includes('/__fixtures__/')) return false;
  if (path.includes('/mocks/') || path.includes('/__mocks__/')) return false;
  // jsdom storage stubs / test infrastructure, not app content.
  if (path.includes('/tests/setup.')) return false;
  return true;
};

// `../**` resolves to `src/**` from this directory.
const modules = import.meta.glob(['../**/*.ts', '../**/*.tsx'], {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

const toRepoPath = (globPath: string): string =>
  `src/${globPath.replace(/\\/g, '/').replace(/^\.\.\//, '')}`;

// Comments are NOT code: headers in this repo legitimately mention the
// removed `storage.ts` / `contentSync` / localStorage envelope. Strings are
// preserved so storage keys and import specifiers still match.
const stripComments = (source: string): string => {
  let out = '';
  let i = 0;
  let inStr: string | null = null;
  while (i < source.length) {
    const char = source[i] as string;
    const next = source[i + 1] as string | undefined;
    if (inStr !== null) {
      out += char;
      if (char === '\\') {
        out += next ?? '';
        i += 2;
        continue;
      }
      if (char === inStr) inStr = null;
      i += 1;
      continue;
    }
    if (char === '"' || char === "'" || char === '`') {
      inStr = char;
      out += char;
      i += 1;
      continue;
    }
    if (char === '/' && next === '/') {
      while (i < source.length && source[i] !== '\n') i += 1;
      continue;
    }
    if (char === '/' && next === '*') {
      i += 2;
      while (i < source.length && !(source[i] === '*' && source[i + 1] === '/')) i += 1;
      i += 2;
      continue;
    }
    out += char;
    i += 1;
  }
  return out;
};

type ProductionFile = { path: string; code: string };

const productionFiles: ProductionFile[] = [];
for (const [globPath, source] of Object.entries(modules)) {
  if (!isProductionSource(globPath)) continue;
  productionFiles.push({ path: toRepoPath(globPath), code: stripComments(source) });
}

// ---- 1. Retired storage modules / symbols ----

const RETIRED_IMPORT_TOKENS = ['model/services/storage', 'versionedStorage', 'contentSync'];

const SPECIFIER_PATTERNS = [
  /\bfrom\s*(['"])([^'"]+)\1/g,
  /\bimport\s*\(\s*(['"])([^'"]+)\1/g,
  /\bimport\s*(['"])([^'"]+)\1/g,
  /\brequire\s*\(\s*(['"])([^'"]+)\1/g,
];

const collectRetiredImports = (): string[] => {
  const failures: string[] = [];
  for (const { path, code } of productionFiles) {
    for (const pattern of SPECIFIER_PATTERNS) {
      for (const match of code.matchAll(pattern)) {
        const specifier = match[2] as string;
        const token = RETIRED_IMPORT_TOKENS.find((candidate) => specifier.includes(candidate));
        if (token !== undefined) {
          failures.push(`${path} imports "${specifier}" (retired token: ${token})`);
        }
      }
    }
    // Non-import reintroduction of the two retired symbols.
    for (const token of ['versionedStorage', 'contentSync']) {
      if (new RegExp(`\\b${token}\\b`).test(code)) {
        failures.push(`${path} references retired symbol "${token}"`);
      }
    }
  }
  return failures;
};

// ---- 2. Legacy content keys ----

// The exact keys the old storage services persisted content under. i18next
// `localStorage` detector names and non-content keys (language/theme/...)
// are deliberately absent.
const LEGACY_CONTENT_KEYS = new Set([
  'resume.about.content',
  'resume.contact.content',
  'resume.projects',
  'resume.skills',
  'resume.jobs',
  'technologies',
  'resume.technologies',
]);

const STORAGE_KEY_CALLS = [
  /\b(?:localStorage|sessionStorage)\s*\.\s*(?:getItem|setItem|removeItem)\s*\(\s*(['"`])([^'"`]+)\1/g,
  /\b(?:localStorage|sessionStorage)\s*\[\s*(['"`])([^'"`]+)\1\s*\]/g,
];

const collectLegacyKeyAccesses = (): string[] => {
  const failures: string[] = [];
  for (const { path, code } of productionFiles) {
    for (const pattern of STORAGE_KEY_CALLS) {
      for (const match of code.matchAll(pattern)) {
        const key = match[2] as string;
        if (LEGACY_CONTENT_KEYS.has(key)) {
          failures.push(`${path} accesses legacy content key "${key}"`);
        }
      }
    }
  }
  return failures;
};

// ---- 3. Allowed non-content localStorage files ----

// Non-content preferences stay local (E2 keeps them out of scope). Any NEW
// production file touching localStorage must be reviewed and added here.
const ALLOWED_STORAGE_FILES = new Set([
  'src/shared/lib/i18n/config/i18n.ts',
  'src/shared/lib/i18n/hooks/useLanguage.ts',
  'src/shared/lib/contexts/ThemeContext/ui/ThemeContext.tsx',
  'src/shared/lib/imageDir/imageDir.ts',
  'src/features/AdminAbout/ui/AboutEditorList/lib/collapseState.ts',
]);

const STORAGE_MENTION = /\b(?:localStorage|sessionStorage)\b/;

const storageMentioningFiles = productionFiles
  .filter(({ code }) => STORAGE_MENTION.test(code))
  .map(({ path }) => path);

const collectUnexpectedStorageFiles = (): string[] =>
  storageMentioningFiles.filter((path) => !ALLOWED_STORAGE_FILES.has(path));

// ============================================================
// Assertions
// ============================================================

describe('E2 §5 storage cleanup invariant', () => {
  it('the source scan is not vacuous', () => {
    // Guard against a silently-broken glob/filter: today the unit suite
    // scans hundreds of production files and finds the allowed storage
    // usages. Near-zero means the scan is dead and every guard below would
    // pass vacuously.
    expect(productionFiles.length).toBeGreaterThan(100);
    expect(storageMentioningFiles.length).toBeGreaterThanOrEqual(4);
    expect(productionFiles.some(({ path }) => path.endsWith('.tsx'))).toBe(true);
  });

  it('no production imports of the retired storage modules or symbols', () => {
    const failures = collectRetiredImports();
    expect(failures, `${failures.length} retired storage reference(s)`).toEqual([]);
  });

  it('no production reads/writes of legacy content keys', () => {
    const failures = collectLegacyKeyAccesses();
    expect(failures, `${failures.length} legacy content key access(es)`).toEqual([]);
  });

  it('localStorage usage stays confined to the allowlisted non-content files', () => {
    const unexpected = collectUnexpectedStorageFiles();
    expect(
      unexpected,
      `unreviewed localStorage usage in production files:\n      ${unexpected.join('\n      ')}`
    ).toEqual([]);
  });

  it('every allowlisted storage file still exists in the scan', () => {
    // The allowlist must not rot: a renamed/deleted file should remove its
    // entry here instead of silently whitelisting nothing.
    const scanned = new Set(productionFiles.map(({ path }) => path));
    const missing = [...ALLOWED_STORAGE_FILES].filter((path) => !scanned.has(path)).sort();
    expect(missing, `allowlisted files missing from the scan: ${missing.join(', ')}`).toEqual([]);
  });
});
