#!/usr/bin/env node
/**
 * One-command health check for the OpenCode setup.
 *
 * Runs the project contract + self-tests, the global config validator, the
 * diagnostics baseline gate, the SCSS style contract and a whitespace check.
 * Every step is read-only; nothing is fixed or committed.
 *
 * Usage: npm run opencode:doctor
 */
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const refsHome =
  process.env.OPENCODE_REFERENCES_HOME ?? join(homedir(), '.local/share/opencode-references');
let globalRepo = process.env.OPENCODE_CONFIG_HOME ?? join(refsHome, 'opencode-config');
if (!existsSync(globalRepo)) globalRepo = join(homedir(), 'opencode-config');

const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
const globalChecker = join(globalRepo, 'shared', 'scripts', 'check-config.mjs');

const steps = [
  {
    label: 'project self-test',
    command: process.execPath,
    args: ['scripts/check-opencode-contract.mts', '--self-test'],
  },
  { label: 'project contract', command: npm, args: ['run', 'check:opencode-contract'] },
  { label: 'global self-test', command: process.execPath, args: [globalChecker, '--self-test'] },
  {
    label: 'global static check',
    command: process.execPath,
    args: [globalChecker, '--static-only'],
  },
  { label: 'diagnostics baseline', command: npm, args: ['run', 'check:diagnostics-baseline'] },
  { label: 'stylelint', command: npm, args: ['run', 'lint:styles'] },
  { label: 'git whitespace', command: 'git', args: ['diff', '--check'] },
];

console.log(`opencode doctor — project: ${ROOT}`);
console.log(`opencode doctor — global:  ${globalRepo}`);
const failed = [];
for (const step of steps) {
  console.log(`\n=== ${step.label} ===`);
  const result = spawnSync(step.command, step.args, { cwd: ROOT, stdio: 'inherit' });
  if (result.error || result.status !== 0) {
    failed.push(step.label);
    console.error(`--- ${step.label}: FAIL`);
  } else {
    console.log(`--- ${step.label}: PASS`);
  }
}

if (failed.length) {
  console.error(`\nopencode doctor FAIL: ${failed.join(', ')}`);
  process.exit(1);
}
console.log(`\nopencode doctor OK: ${steps.length}/${steps.length} steps passed`);
