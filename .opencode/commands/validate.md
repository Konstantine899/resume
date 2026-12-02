---
description: 'Run the full frontend validation pipeline'
agent: frontend-dev
---

Run these read-only commands in resume-frontend, in order: `npm run type-check`, `npm run lint:all`, `npx vitest run --project=unit --coverage`, `npm run check:public-api`. They are the same stages as `npm run validate` but stay inside this role's shell allowlist. Do not skip or disable checks; fix failures in the code, rerun the failing command and report each command with its final output.
