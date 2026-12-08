---
description: 'Human-only handoff for Playwright app tests'
agent: frontend-dev
---

This check is human-only: `npm run test:app` is not in frontend-dev's allowlist (see frontend-dev.md and AGENTS.md:18). Do not run it, do not add a permission, and do not weaken or skip checks. Return to `frontend-orchestrator` with exactly: "Human action required: run `npm run test:app` after explicit user approval."
