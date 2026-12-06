# resume-frontend — OpenCode workflow

This project uses OpenCode V2. The repository keeps the project layer in
`opencode.json`, `AGENTS.md`, `.opencode/agents/*.md` and
`.opencode/commands/*.md`. Do not create `.opencode/opencode.json(c)`: it would
override the root config.

## Prerequisites

- Node.js v26.13.0 (installed via nvm, not on the default WSL PATH):

  ```sh
  export PATH="$HOME/.nvm/versions/node/v26.13.0/bin:$PATH"
  npm ci
  ```

- OpenCode CLI v2 (`opencode --version`). The V2 installer is
  `curl -fsSL https://opencode.ai/v2/install | bash`; the old
  `https://opencode.ai/install` endpoint installs V1 and refuses V2 configs.
- The trusted wrapper repository at `C:\Users\Konstantine\opencode-config`,
  which provides `shared/scripts/opencode-project.sh` and `.ps1`.

## Loading the project layer

Start OpenCode **only** through the trusted wrapper:

```sh
/mnt/c/Users/Konstantine/opencode-config/shared/scripts/opencode-project.sh resume-frontend
```

The wrapper unsets `OPENCODE_DISABLE_PROJECT_CONFIG`, exports `OPENCODE_CONFIG`
(`profiles/wsl-coder/config.jsonc`) and runs `opencode --standalone`. A plain
`opencode` invocation in this directory is not the supported way to load the
project layer.

Context7 is a remote MCP server and uses OAuth. If `opencode mcp list` reports
that it needs authentication, sign in via `/mcps`; do not put API keys into
configuration files.

## Checks

- `npm run check:opencode-contract` — compares the Markdown definitions with
  `config/opencode-contract.json` (frontmatter, ordered permissions, descriptions,
  `prompt_sha256`) and then requires the dynamic `opencode debug agents` view.
  A files-only pass is **not** a pass.
- `npm run validate` — full frontend validation (human-only script; agents run
  the decomposed allowlisted commands instead).
- `node scripts/hash-opencode-prompts.mts <root> <out.json>` — regenerate prompt
  hashes after any agent or command body change, then update the contract.

See `AGENTS.md` for the command ownership rules and the list of commands that
are human-only.
