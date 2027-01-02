// config/vite/__tests__/resolveAnalyzeFlag.test.ts
//
// `npm run build:analyze` runs `vite build --mode analyze` (no env file), so
// analyze detection must honor the Vite mode as well as ANALYZE=true/1.
import { describe, expect, it } from 'vitest';

import { resolveAnalyzeFlag } from '../resolveAnalyzeFlag.ts';

describe('resolveAnalyzeFlag', () => {
  it('enables analyze when mode is "analyze" regardless of env', () => {
    expect(resolveAnalyzeFlag('analyze', undefined)).toBe(true);
    expect(resolveAnalyzeFlag('analyze', 'false')).toBe(true);
    expect(resolveAnalyzeFlag('analyze', '0')).toBe(true);
  });

  it('disables analyze for production mode when env is undefined', () => {
    expect(resolveAnalyzeFlag('production', undefined)).toBe(false);
  });

  it('enables analyze when env is "true" or "1"', () => {
    expect(resolveAnalyzeFlag('production', 'true')).toBe(true);
    expect(resolveAnalyzeFlag('production', '1')).toBe(true);
    expect(resolveAnalyzeFlag('development', 'true')).toBe(true);
    expect(resolveAnalyzeFlag('development', '1')).toBe(true);
  });

  it('disables analyze for env "false" and other values', () => {
    expect(resolveAnalyzeFlag('production', 'false')).toBe(false);
    expect(resolveAnalyzeFlag('production', '0')).toBe(false);
    expect(resolveAnalyzeFlag('production', '')).toBe(false);
    expect(resolveAnalyzeFlag('production', 'TRUE')).toBe(false);
    expect(resolveAnalyzeFlag('production', 'yes')).toBe(false);
  });
});
