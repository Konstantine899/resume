---
name: opencode-config-closeout
description: Close an OpenCode V2 config gap in resume-frontend — edit agents/commands, recompute prompt_sha256, update the contract, run contract and global checkers.
---

# OpenCode config closeout

1. Read AGENTS.md and config/opencode-contract.json first.
2. Change only the owning file: role definitions in `.opencode/agents/*.md`, slash commands in `.opencode/commands/*.md`, infrastructure in root `opencode.json`.
3. Recompute hashes: `node scripts/hash-opencode-prompts.mts . /tmp/opencode/prompt-hashes.json`.
4. Put every new `description`, `steps`, `permissions`, `agent`, `subagent` and hash into `config/opencode-contract.json`.
5. Run `npm run check:opencode-contract`; require source `files (exact) + opencode debug agents (effective config)`, plus `opencode debug commands (effective config)` when available. If commands have no dynamic source, accept them as files-only, but never accept a files-only result for agents.
6. Run the global checker with the trusted wrapper; never create `.opencode/opencode.json(c)` and never add top-level `permissions`/`policies`/`plugins`/`providers`.
7. Report exact commands and results. Do not commit or push without explicit user approval.
