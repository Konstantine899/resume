import { gzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import {
  classifyChunkName,
  classifyJsFile,
  evaluateBundle,
  extractChunkName,
  measureGzipSize,
  shouldMeasureFile,
  type BudgetConfig,
  type MeasuredFile,
} from '../bundle-budget.mts';

describe('extractChunkName', () => {
  it('extracts the Vite chunk name before the hash', () => {
    expect(extractChunkName('public/vendor.DE6VW_1m.js')).toBe('vendor');
    expect(extractChunkName('public/index.C7yER-R2.js')).toBe('index');
    expect(extractChunkName('public/zod.-z5DzU3B.js')).toBe('zod');
  });

  it('preserves multi-dot chunk names when stripping only the trailing hash', () => {
    expect(extractChunkName('public/redux-toolkit.modern.DywO4YB4.js')).toBe(
      'redux-toolkit.modern'
    );
    expect(extractChunkName('dist/chunks/i18n.some.hash.DEADBEEF.js')).toBe('i18n.some.hash');
  });

  it('uses only the basename, independent of path separators', () => {
    expect(extractChunkName('/repo/public/index.C7yER-R2.js')).toBe('index');
    expect(extractChunkName('C:\\repo\\public\\vendor.DE6VW_1m.js')).toBe('vendor');
  });

  it('falls back to the bare filename when there is no dot', () => {
    expect(extractChunkName('public/vendor.js')).toBe('vendor');
  });
});

describe('classifyJsFile — exact chunk-name matching', () => {
  const patterns = { vendor: ['vendor'], main: ['index', 'main', 'app'] };

  it('classifies exact vendor and main chunks', () => {
    expect(classifyJsFile('public/vendor.DE6VW_1m.js', patterns)).toBe('vendor');
    expect(classifyJsFile('public/index.C7yER-R2.js', patterns)).toBe('main');
    expect(classifyJsFile('public/main.abc123.js', patterns)).toBe('main');
    expect(classifyJsFile('public/app.abc123.js', patterns)).toBe('main');
  });

  it('does not classify multi-dot chunks as vendor/main', () => {
    expect(classifyJsFile('public/vendor.modern.DywO4YB4.js', patterns)).toBe('chunk');
    expect(classifyJsFile('public/main.foo.abc123.js', patterns)).toBe('chunk');
    expect(classifyJsFile('public/app.v2.abc123.js', patterns)).toBe('chunk');
    expect(classifyJsFile('public/index.extra.abc123.js', patterns)).toBe('chunk');
  });

  it('does not let directory names affect classification', () => {
    expect(classifyJsFile('public/vendor/Button.abc123.js', patterns)).toBe('chunk');
    expect(classifyJsFile('public/main/Button.abc123.js', patterns)).toBe('chunk');
    expect(classifyJsFile('public/index/Button.abc123.js', patterns)).toBe('chunk');
    expect(classifyJsFile('public/app/Button.abc123.js', patterns)).toBe('chunk');
    expect(classifyJsFile('public/vendor/index/someDir/Button.abc123.js', patterns)).toBe('chunk');
  });

  it('does not match unrelated substrings in the chunk name', () => {
    expect(classifyJsFile('public/AdminMainPage.abc123.js', patterns)).toBe('chunk');
    expect(classifyJsFile('public/myvendor.abc123.js', patterns)).toBe('chunk');
    expect(classifyJsFile('public/homepage.abc123.js', patterns)).toBe('chunk');
    expect(classifyJsFile('public/redux-toolkit.modern.DywO4YB4.js', patterns)).toBe('chunk');
  });

  it('falls back to chunk for unknown names and missing patterns', () => {
    expect(classifyChunkName('Button', patterns)).toBe('chunk');
    expect(classifyChunkName('vendor', {})).toBe('chunk');
    expect(classifyChunkName('index')).toBe('chunk');
  });
});

describe('shouldMeasureFile — HTML exclusion', () => {
  it('skips HTML documents such as index.html and stats.html', () => {
    expect(shouldMeasureFile('index.html')).toBe(false);
    expect(shouldMeasureFile('stats.html')).toBe(false);
  });

  it('keeps JS, CSS and binary assets', () => {
    expect(shouldMeasureFile('vendor.DE6VW_1m.js')).toBe(true);
    expect(shouldMeasureFile('index.C7yER-R2.css')).toBe(true);
    expect(shouldMeasureFile('image.webp')).toBe(true);
  });
});

describe('measureGzipSize', () => {
  it('returns a positive compressed size smaller than repetitive input', () => {
    const data = Buffer.from('a'.repeat(10_000));
    const gzipSize = measureGzipSize(data);
    expect(gzipSize).toBeGreaterThan(0);
    expect(gzipSize).toBeLessThan(data.length);
  });

  it('accepts strings and returns the byte length', () => {
    expect(measureGzipSize('')).toBeGreaterThan(0);
    expect(measureGzipSize('const value = 42;')).toBeGreaterThan(0);
  });

  it('compresses at zlib level 9', () => {
    const words = [
      'const',
      'let',
      'function',
      'return',
      'value',
      'item',
      'map',
      'filter',
      'render',
      'state',
    ];
    const makeSample = (seed: number): Buffer => {
      let x = seed >>> 0;
      const parts: string[] = [];
      for (let i = 0; i < 4000; i += 1) {
        x = (Math.imul(x, 1664525) + 1013904223) >>> 0;
        parts.push(`${words[x % words.length]} ${x % 1000};`);
        if (i % 17 === 0) {
          parts.push('shared_constant_identifier'.repeat((x % 3) + 1));
        }
      }
      return Buffer.from(parts.join(' '));
    };

    let sample: Buffer | undefined;
    for (let seed = 1; seed <= 20 && !sample; seed += 1) {
      const candidate = makeSample(seed);
      if (gzipSync(candidate, { level: 9 }).length !== gzipSync(candidate, { level: 1 }).length) {
        sample = candidate;
      }
    }
    expect(sample).toBeDefined();
    if (!sample) return;

    expect(measureGzipSize(sample)).toBe(gzipSync(sample, { level: 9 }).length);
    expect(measureGzipSize(sample)).not.toBe(gzipSync(sample, { level: 1 }).length);
  });
});

describe('evaluateBundle — raw/gzip limits', () => {
  function makeConfig(overrides: Partial<BudgetConfig['budgets']> = {}): BudgetConfig {
    return {
      budgets: {
        chunks: {
          default: { maxSize: 1000, maxSizeGzip: 500 },
          vendor: { maxSize: 3000, maxSizeGzip: 1500 },
          main: { maxSize: 2000, maxSizeGzip: 1000 },
        },
        total: { maxSize: 6000, maxSizeGzip: 3000 },
        assets: { maxSize: 5000 },
        ...overrides,
      },
      patterns: { vendor: ['vendor'], main: ['index', 'main', 'app'] },
    };
  }

  function js(name: string, size: number, gzipSize: number): MeasuredFile {
    return { name: `dist/${name}`, path: `/repo/public/${name}`, size, gzipSize };
  }

  it('passes when raw and gzip are under the limits', () => {
    const result = evaluateBundle([js('Button.abc.js', 900, 400)], makeConfig());
    expect(result.failures).toEqual([]);
    expect(result.jsTotalSize).toBe(900);
    expect(result.jsTotalGzipSize).toBe(400);
  });

  it('applies distinct per-kind raw and gzip limits', () => {
    const vendorPass = evaluateBundle([js('vendor.abc.js', 2500, 1200)], makeConfig());
    expect(vendorPass.failures).toEqual([]);

    for (const name of ['index.abc.js', 'main.abc.js', 'app.abc.js']) {
      const mainPass = evaluateBundle([js(name, 1900, 900)], makeConfig());
      expect(mainPass.failures).toEqual([]);
    }

    const vendorRaw = evaluateBundle([js('vendor.abc.js', 3001, 100)], makeConfig());
    expect(vendorRaw.failures).toHaveLength(1);
    expect(vendorRaw.failures[0]).toContain('(vendor)');
    expect(vendorRaw.failures[0]).toContain('raw');

    const vendorGzip = evaluateBundle([js('vendor.abc.js', 100, 1501)], makeConfig());
    expect(vendorGzip.failures).toHaveLength(1);
    expect(vendorGzip.failures[0]).toContain('(vendor)');
    expect(vendorGzip.failures[0]).toContain('gzip');

    const mainRaw = evaluateBundle([js('index.abc.js', 2001, 100)], makeConfig());
    expect(mainRaw.failures).toHaveLength(1);
    expect(mainRaw.failures[0]).toContain('(main)');

    const mainGzip = evaluateBundle([js('app.abc.js', 100, 1001)], makeConfig());
    expect(mainGzip.failures).toHaveLength(1);
    expect(mainGzip.failures[0]).toContain('(main)');
    expect(mainGzip.failures[0]).toContain('gzip');
  });

  it('keeps multi-dot chunks on the default budget, not vendor/main', () => {
    const result = evaluateBundle(
      [
        js('vendor.modern.abc.js', 2500, 1200),
        js('main.foo.abc.js', 1900, 900),
        js('app.v2.abc.js', 1900, 900),
      ],
      makeConfig({ total: { maxSize: 10_000, maxSizeGzip: 5000 } })
    );
    expect(result.failures).toHaveLength(6);
    for (const line of result.failures) {
      expect(line).toContain('(chunk)');
    }
  });

  it('passes exactly at the equality boundaries', () => {
    const chunkAtLimit = evaluateBundle([js('Button.abc.js', 1000, 500)], makeConfig());
    expect(chunkAtLimit.failures).toEqual([]);

    const vendorAtLimit = evaluateBundle([js('vendor.abc.js', 3000, 1500)], makeConfig());
    expect(vendorAtLimit.failures).toEqual([]);

    const totalAtLimit = evaluateBundle(
      [js('vendor.abc.js', 2500, 1200), js('index.abc.js', 1900, 900)],
      makeConfig({ total: { maxSize: 4400, maxSizeGzip: 2100 } })
    );
    expect(totalAtLimit.failures).toEqual([]);
    expect(totalAtLimit.jsTotalSize).toBe(4400);
    expect(totalAtLimit.jsTotalGzipSize).toBe(2100);
  });

  it('fails on raw chunk over-limit with file, kind and both values', () => {
    const result = evaluateBundle([js('Button.abc.js', 1001, 400)], makeConfig());
    expect(result.failures).toHaveLength(1);
    const line = result.failures[0]!;
    expect(line).toContain('dist/Button.abc.js');
    expect(line).toContain('(chunk)');
    expect(line).toContain('raw');
    expect(line).toContain('>');
  });

  it('fails on gzip chunk over-limit with file, kind and both values', () => {
    const result = evaluateBundle([js('Button.abc.js', 900, 501)], makeConfig());
    expect(result.failures).toHaveLength(1);
    const line = result.failures[0]!;
    expect(line).toContain('dist/Button.abc.js');
    expect(line).toContain('(chunk)');
    expect(line).toContain('gzip');
    expect(line).toContain('>');
  });

  it('classifies by basename even when the directory path contains main/vendor', () => {
    const file: MeasuredFile = {
      name: 'dist/main/Button.abc.js',
      path: '/repo/public/main/Button.abc.js',
      size: 1001,
      gzipSize: 400,
    };
    const result = evaluateBundle([file], makeConfig());
    expect(result.failures[0]).toContain('(chunk)');
  });

  it('fails on total raw over-limit', () => {
    const result = evaluateBundle(
      [js('vendor.abc.js', 900, 400), js('index.abc.js', 1101, 400)],
      makeConfig({ total: { maxSize: 2000, maxSizeGzip: 1000 } })
    );
    expect(result.failures.some((f) => f.includes('TOTAL raw'))).toBe(true);
  });

  it('fails on total gzip over-limit', () => {
    const result = evaluateBundle(
      [js('vendor.abc.js', 900, 500), js('index.abc.js', 900, 501)],
      makeConfig({ total: { maxSize: 2000, maxSizeGzip: 1000 } })
    );
    expect(result.failures.some((f) => f.includes('TOTAL gzip'))).toBe(true);
  });

  it('excludes CSS files from the binary asset total', () => {
    const css: MeasuredFile = {
      name: 'dist/index.css',
      path: '/repo/public/index.css',
      size: 1200,
      gzipSize: 0,
    };
    const result = evaluateBundle([js('Button.abc.js', 900, 400), css], makeConfig());
    expect(result.failures).toEqual([]);
    expect(result.binaryFileCount).toBe(0);
    expect(result.binaryTotalSize).toBe(0);
  });

  it('checks individual assets and binary asset total separately from JS', () => {
    const asset: MeasuredFile = {
      name: 'dist/image.webp',
      path: '/repo/public/image.webp',
      size: 1200,
      gzipSize: 0,
    };
    const config = makeConfig();
    config.budgets.assets.maxSize = 1100;
    const result = evaluateBundle([js('Button.abc.js', 900, 400), asset], config);
    expect(result.binaryFileCount).toBe(1);
    expect(result.binaryTotalSize).toBe(1200);
    expect(result.failures.some((f) => f.includes('dist/image.webp'))).toBe(true);
    expect(result.failures.some((f) => f.includes('ASSETS TOTAL'))).toBe(true);
  });
});
