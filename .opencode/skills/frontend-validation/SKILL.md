---
name: frontend-validation
description: Run the allowlisted resume-frontend checks (type-check, lint, lint:styles, unit and Storybook Vitest, public API, specs, contract, build) without mutating files.
---

# Frontend validation

- Prefer `npm run type-check`, `npm run lint`, `npm run lint:styles`, `npm run lint:all`, `npx vitest run --project=unit`, `npx vitest run --project=storybook`, `npm run check:public-api`, `npm run check:spec`, `npm run check:contract`, `npm run check:opencode-contract`, `npm run build`.
- `npm run validate` and `npm run validate:fix` are human-only; agents run only the decomposed allowlisted sequence `npm run type-check`, `npm run lint:all`, `npx vitest run --project=unit --coverage`, `npm run check:public-api`. Never use `--fix`, `format`, `validate:fix` or `lint:styles:fix`.
- `npm run test:app` is human-only; return a handoff instead of running it.
- Report each command with its exact final output; never weaken or skip a check.
