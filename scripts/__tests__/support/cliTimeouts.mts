/**
 * Explicit timeouts for CLI integration tests that spawn a child `node`
 * process per call via `execFile`. Passing tests take ~1.4–5.8s, so Vitest's
 * default 5000ms test timeout is too tight. The `execFile` timeout inside the
 * helpers stays at 60_000ms and is intentionally unaffected.
 */

/** Per-test timeout for tests that await `runTool`/`runCli`/`runGitIgnore`. */
export const SPAWN_TEST_TIMEOUT_MS = 30_000;

/** Hook timeout for `beforeAll`/`beforeEach` hooks that spawn CLI processes. */
export const SPAWN_HOOK_TIMEOUT_MS = 60_000;
