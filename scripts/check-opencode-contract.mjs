#!/usr/bin/env node
/**
 * Machine check for the agent/command contract (plan §12, follow-up plan §3).
 *
 * Two views are compared against config/opencode-contract.json:
 *   1. files   — `.opencode/*.md` frontmatter + prompt hashes + root opencode.json
 *                (exact sets, ordered permissions, fields, forbidden keys, and
 *                the absence of agents/commands in the root config).
 *   2. dynamic — `opencode debug agents` = the effective config as OpenCode
 *                sees it (presence, mode/model/steps, ordered permission rules).
 *                Global/built-in rules are merged in by OpenCode, so the
 *                contract rules are matched as an ordered subsequence and
 *                `~/` resources are expanded to the home directory.
 *
 * The dynamic view is mandatory: a files-only result is not reported as a pass.
 * `/api/config` is not used as the primary source: in this version it returns
 * only `{ type, path }` (config sources), not the merged config. `debug agents`
 * is the fallback documented in §12.3 and does expose permissions.
 *
 * No new dependencies. Run with `npm run check:opencode-contract`.
 */
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
const CONTRACT_FILE = join(ROOT, 'config', 'opencode-contract.json');
const ROOT_CONFIG = join(ROOT, 'opencode.json');
const AGENTS_DIR = join(ROOT, '.opencode', 'agents');
const COMMANDS_DIR = join(ROOT, '.opencode', 'commands');
const SKILLS_DIR = join(ROOT, '.opencode', 'skills');
const FORBIDDEN = ['permissions', 'policies', 'plugins', 'providers'];
const ROOT_DEFINITIONS = ['agents', 'commands'];
const CONTRACT_VERSION = 2;

// Prompt hashes are computed over the Markdown body after frontmatter (or the
// whole command file), with CRLF normalized and trailing whitespace removed.
const normalizePrompt = (text) => text.replace(/\r\n?/g, '\n').trimEnd();
const promptHash = (text) => createHash('sha256').update(normalizePrompt(text)).digest('hex');
const markdownBody = (text) => {
  const match = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(text);
  return match ? text.slice(match[0].length) : text;
};

function readJson(path) {
  try {
    return JSON.parse(readFileSync(path, 'utf8'));
  } catch (error) {
    throw new Error(`cannot read/parse ${relative(ROOT, path)}: ${error.message}`);
  }
}

const norm = (value) => (value === undefined || value === null ? '' : String(value));
const fmt = (value) => (value === undefined || value === null ? '<absent>' : JSON.stringify(value));
const unquote = (value) => {
  const trimmed = value.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1);
  }
  return trimmed;
};

function parseFrontmatter(file) {
  const text = readFileSync(file, 'utf8');
  const match = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(text);
  if (!match) throw new Error(`${relative(ROOT, file)}: missing YAML frontmatter`);
  const frontmatter = match[1];
  const out = { body: text.slice(match[0].length).trim() };

  const scalar = (key) => {
    const found = new RegExp(`^[ \\t]*${key}:[ \\t]*(.+?)[ \\t]*$`, 'm').exec(frontmatter);
    if (!found) return undefined;
    const value = unquote(found[1]);
    if (key === 'steps') return Number(value);
    if (value === 'true') return true;
    if (value === 'false') return false;
    return value;
  };

  for (const key of ['description', 'mode', 'model', 'steps', 'agent', 'subagent']) {
    const value = scalar(key);
    if (value !== undefined) out[key] = value;
  }

  // Ordered rules, written by Prettier with single quotes:
  //   - action: edit
  //     resource: '*'
  //     effect: deny
  const permissionPattern =
    /^[ \t]*-[ \t]+action:[ \t]*([A-Za-z0-9_*]+)[ \t]*\r?\n[ \t]+resource:[ \t]*("[^"]*"|'[^']*')[ \t]*\r?\n[ \t]+effect:[ \t]*(allow|ask|deny)[ \t]*$/gm;
  const permissions = [];
  let permission;
  while ((permission = permissionPattern.exec(frontmatter)) !== null) {
    permissions.push({
      action: permission[1],
      resource: unquote(permission[2]),
      effect: permission[3],
    });
  }
  if (permissions.length) out.permissions = permissions;
  return out;
}

function listMarkdown(directory) {
  const found = new Map();
  const walk = (current) => {
    if (!existsSync(current)) return;
    for (const entry of readdirSync(current, { withFileTypes: true })) {
      const path = join(current, entry.name);
      if (entry.isDirectory()) walk(path);
      else if (entry.isFile() && entry.name.endsWith('.md')) {
        found.set(entry.name.slice(0, -3), path);
      }
    }
  };
  walk(directory);
  return found;
}

function buildFileView() {
  const rootConfig = readJson(ROOT_CONFIG);
  const agents = new Map();
  for (const [id, path] of listMarkdown(AGENTS_DIR)) {
    const frontmatter = parseFrontmatter(path);
    agents.set(id, {
      description: frontmatter.description,
      mode: frontmatter.mode,
      model: frontmatter.model,
      steps: frontmatter.steps,
      permissions: frontmatter.permissions ?? [],
      prompt_sha256: promptHash(markdownBody(readFileSync(path, 'utf8'))),
    });
  }
  const commands = new Map();
  for (const [id, path] of listMarkdown(COMMANDS_DIR)) {
    const frontmatter = parseFrontmatter(path);
    commands.set(id, {
      description: frontmatter.description,
      agent: frontmatter.agent,
      subagent: frontmatter.subagent,
      prompt_sha256: promptHash(markdownBody(readFileSync(path, 'utf8'))),
    });
  }
  const skills = new Map();
  if (existsSync(SKILLS_DIR)) {
    for (const dir of readdirSync(SKILLS_DIR, { withFileTypes: true })) {
      if (!dir.isDirectory()) continue;
      const path = join(SKILLS_DIR, dir.name, 'SKILL.md');
      if (!existsSync(path)) continue;
      const text = readFileSync(path, 'utf8');
      const frontmatter = parseFrontmatter(path);
      skills.set(dir.name, {
        id: dir.name,
        description: frontmatter.description,
        prompt_sha256: promptHash(markdownBody(text)),
      });
    }
  }
  return {
    agents,
    commands,
    skills,
    default_agent: rootConfig.default_agent,
    forbidden: FORBIDDEN.filter((key) => Object.hasOwn(rootConfig, key) && rootConfig[key] != null),
    rootDefinitions: ROOT_DEFINITIONS.filter(
      (key) => Object.hasOwn(rootConfig, key) && rootConfig[key] != null
    ),
  };
}

function fetchDynamicView() {
  const result = spawnSync('opencode', ['debug', 'agents'], {
    cwd: ROOT,
    encoding: 'utf8',
    timeout: 25000,
  });
  if (result.error || result.status !== 0) return null;
  const output = result.stdout || '';
  const start = output.indexOf('[');
  const end = output.lastIndexOf(']');
  if (start < 0 || end <= start) return null;
  try {
    const list = JSON.parse(output.slice(start, end + 1));
    if (!Array.isArray(list)) return null;
    return new Map(list.map((agent) => [agent.id, agent]));
  } catch {
    return null;
  }
}

function compareFiles(view, contract) {
  const problems = [];
  const expectedAgents = new Map(contract.agents.map((agent) => [agent.id, agent]));
  const expectedCommands = new Map(contract.commands.map((command) => [command.id, command]));

  if (contract.version !== CONTRACT_VERSION) {
    problems.push(
      `files: contract.version: expected ${CONTRACT_VERSION}, got ${fmt(contract.version)}`
    );
  }
  for (const key of view.rootDefinitions) {
    problems.push(`files: root config defines ${key}; definitions must live in .opencode/*.md`);
  }

  for (const id of expectedAgents.keys()) {
    if (!view.agents.has(id)) problems.push(`files: - agent ${id} (missing)`);
  }
  for (const id of view.agents.keys()) {
    if (!expectedAgents.has(id)) problems.push(`files: + agent ${id} (unexpected)`);
  }
  for (const id of expectedCommands.keys()) {
    if (!view.commands.has(id)) problems.push(`files: - command ${id} (missing)`);
  }
  for (const id of view.commands.keys()) {
    if (!expectedCommands.has(id)) problems.push(`files: + command ${id} (unexpected)`);
  }

  const expectedSkills = new Map((contract.skills ?? []).map((skill) => [skill.id, skill]));
  for (const id of expectedSkills.keys()) {
    if (!view.skills.has(id)) problems.push(`files: - skill ${id} (missing)`);
  }
  for (const id of view.skills.keys()) {
    if (!expectedSkills.has(id)) problems.push(`files: + skill ${id} (unexpected)`);
  }
  for (const [id, expected] of expectedSkills) {
    const actual = view.skills.get(id);
    if (!actual) continue;
    for (const key of ['description', 'prompt_sha256']) {
      if (norm(expected[key]) !== norm(actual[key])) {
        problems.push(
          `files: skill ${id}.${key}: expected ${fmt(expected[key])}, got ${fmt(actual[key])}`
        );
      }
    }
  }

  for (const [id, expected] of expectedAgents) {
    const actual = view.agents.get(id);
    if (!actual) continue;
    for (const key of ['description', 'mode', 'model', 'steps']) {
      if (norm(expected[key]) !== norm(actual[key])) {
        problems.push(
          `files: agent ${id}.${key}: expected ${fmt(expected[key])}, got ${fmt(actual[key])}`
        );
      }
    }
    const expectedPermissions = expected.permissions ?? [];
    const actualPermissions = actual.permissions ?? [];
    if (JSON.stringify(actualPermissions) !== JSON.stringify(expectedPermissions)) {
      problems.push(
        `files: agent ${id}.permissions: expected ${fmt(expectedPermissions)}, got ${fmt(actualPermissions)}`
      );
    }
    if (!expected.prompt_sha256) {
      problems.push(`files: agent ${id}.prompt_sha256 missing in contract`);
    } else if (norm(expected.prompt_sha256) !== norm(actual.prompt_sha256)) {
      problems.push(
        `files: agent ${id}.prompt_sha256: expected ${expected.prompt_sha256}, got ${actual.prompt_sha256}`
      );
    }
  }

  for (const [id, expected] of expectedCommands) {
    const actual = view.commands.get(id);
    if (!actual) continue;
    for (const key of ['description', 'agent', 'subagent']) {
      if (norm(expected[key]) !== norm(actual[key])) {
        problems.push(
          `files: command ${id}.${key}: expected ${fmt(expected[key])}, got ${fmt(actual[key])}`
        );
      }
    }
    if (!expected.prompt_sha256) {
      problems.push(`files: command ${id}.prompt_sha256 missing in contract`);
    } else if (norm(expected.prompt_sha256) !== norm(actual.prompt_sha256)) {
      problems.push(
        `files: command ${id}.prompt_sha256: expected ${expected.prompt_sha256}, got ${actual.prompt_sha256}`
      );
    }
  }

  if (norm(contract.default_agent) !== norm(view.default_agent)) {
    problems.push(
      `files: default_agent: expected ${fmt(contract.default_agent)}, got ${fmt(view.default_agent)}`
    );
  }
  for (const key of view.forbidden) {
    problems.push(`files: forbidden top-level key present: ${key}`);
  }
  return problems;
}

function compareDynamic(dynamic, contract) {
  const problems = [];
  const home = homedir();
  const expand = (resource) =>
    resource.startsWith('~/') ? join(home, resource.slice(2)) : resource;

  for (const expected of contract.agents) {
    const actual = dynamic.get(expected.id);
    if (!actual) {
      problems.push(`dynamic: - agent ${expected.id} (not in effective config)`);
      continue;
    }
    if (norm(expected.mode) !== norm(actual.mode)) {
      problems.push(
        `dynamic: agent ${expected.id}.mode: expected ${fmt(expected.mode)}, got ${fmt(actual.mode)}`
      );
    }
    const model = actual.model;
    const actualModel = model
      ? `${model.providerID}/${model.id}${model.variant ? `#${model.variant}` : ''}`
      : undefined;
    if (norm(expected.model) !== norm(actualModel)) {
      problems.push(
        `dynamic: agent ${expected.id}.model: expected ${fmt(expected.model)}, got ${fmt(actualModel)}`
      );
    }
    if (norm(expected.steps) !== norm(actual.steps)) {
      problems.push(
        `dynamic: agent ${expected.id}.steps: expected ${fmt(expected.steps)}, got ${fmt(actual.steps)}`
      );
    }

    // OpenCode merges global/built-in rules into each agent. Match the
    // contract's ordered rules as a subsequence of the effective rules.
    const effective = (actual.permissions ?? []).map((rule) => ({
      action: rule.action,
      resource: expand(rule.resource),
      effect: rule.effect,
    }));
    let cursor = 0;
    for (const rule of expected.permissions ?? []) {
      const target = { ...rule, resource: expand(rule.resource) };
      let found = false;
      while (cursor < effective.length) {
        const candidate = effective[cursor++];
        if (
          candidate.action === target.action &&
          candidate.resource === target.resource &&
          candidate.effect === target.effect
        ) {
          found = true;
          break;
        }
      }
      if (!found) {
        problems.push(
          `dynamic: agent ${expected.id}: rule ${fmt(rule)} missing/out of order in effective config`
        );
      }
    }
  }
  return problems;
}

function main() {
  let contract;
  try {
    contract = readJson(CONTRACT_FILE);
  } catch (error) {
    console.error(`contract FAIL: ${error.message}`);
    process.exit(1);
  }

  const problems = [];
  for (const name of ['opencode.json', 'opencode.jsonc']) {
    const path = join(ROOT, '.opencode', name);
    if (existsSync(path))
      problems.push(`${relative(ROOT, path)} exists (overrides the root config)`);
  }

  let fileView;
  try {
    fileView = buildFileView();
  } catch (error) {
    console.error(`contract FAIL: ${error.message}`);
    process.exit(1);
  }
  problems.push(...compareFiles(fileView, contract));

  const dynamic = fetchDynamicView();
  if (dynamic) {
    problems.push(...compareDynamic(dynamic, contract));
    console.log('source: files (exact) + opencode debug agents (effective config)');
  } else {
    problems.push('dynamic: `opencode debug agents` unavailable — files-only result is not a pass');
  }

  if (problems.length) {
    console.error(`contract FAIL: ${problems.length} mismatch(es)`);
    for (const problem of problems) console.error(`  - ${problem}`);
    process.exit(1);
  }
  console.log(
    `contract OK: ${contract.agents.length} agents, ${contract.commands.length} commands, ${contract.skills.length} skills`
  );
}

main();
