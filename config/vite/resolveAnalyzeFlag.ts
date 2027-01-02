// config/vite/resolveAnalyzeFlag.ts

/**
 * Resolves whether the bundle visualizer ("analyze" build) should be enabled.
 *
 * Enabled cross-platform by either the Vite CLI mode (`npm run build:analyze`,
 * i.e. `vite build --mode analyze`) or the ANALYZE env var set to `true` / `1`.
 */
export function resolveAnalyzeFlag(mode: string, envValue: string | undefined): boolean {
  return mode === 'analyze' || envValue === 'true' || envValue === '1';
}
