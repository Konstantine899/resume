---
description: 'Run read-only verification checks without modifying files'
agent: tester
---

Run the read-only checks in resume-frontend one by one: `npm run type-check`, `npm run lint:all`, `npm run lint:styles`, `npm run format:check`, `npx vitest run *`, `npm run check:public-api`, `npm run check:spec`, `npm run check:contract`, `npm run check:opencode-contract`. Do not use `--fix` variants, do not disable or weaken any check, and do not edit files. Report each failing command together with its exact output.
