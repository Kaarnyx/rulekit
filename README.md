<img src="assets/logo.svg" alt="RuleKit logo" width="64" height="64">

# RuleKit

**The missing package manager for AI coding rules.**

Install and maintain stack-specific instructions for Claude Code, Cursor, Codex, and Windsurf. RuleKit ships ten templates, runs offline after installation, and preserves existing project instructions.

![License MIT](https://img.shields.io/badge/license-MIT-blue) ![Node.js 22 or newer](https://img.shields.io/badge/Node.js-22%2B-43853d) ![Runtime dependencies zero](https://img.shields.io/badge/runtime_dependencies-0-16725d)

After npm publication:

```sh
npx rulekit-cli add nextjs --agent claude
```

## Why RuleKit?

Start with stack-specific guidance and maintain it across agents from one template library. Preview before writing, retain team instructions, and see which generated rules changed or need an update.

## Quick start

From a local source checkout, use Node.js 22 or newer:

```sh
node bin/rulekit.js list
node bin/rulekit.js show nextjs --agent cursor
node bin/rulekit.js add nextjs --agent claude --dry-run
```

[Verified terminal demonstration](assets/demo.svg)

## Installation

To try the package before publication, run `npm pack` in the checkout. In a separate project, run `npm install --save-dev /path/to/rulekit-cli-0.1.0.tgz`, then `npm exec -- rulekit --help`. PowerShell users can use `npm.cmd` if script execution is restricted.

After publication, use `npx rulekit-cli` for one-off commands or `npm install --save-dev rulekit-cli` for a locked team version. For a global install, run `npm install --global rulekit-cli`, then run `rulekit --version` or `rulekit list`. To see how to enable the repository and npm badges after publication, see the [release guide](docs/release-guide.md).

## Supported AI agents

| Agent | ID | RuleKit output |
| --- | --- | --- |
| Claude Code | `claude` | Managed sections in `CLAUDE.md` |
| Cursor | `cursor` | Dedicated `.cursor/rules/rulekit-*.mdc` files |
| OpenAI Codex | `codex` | Managed sections in `AGENTS.md` |
| Windsurf | `windsurf` | Dedicated `.windsurf/rules/rulekit-*.md` files |

See [activation and scope](docs/agent-compatibility.md).

## Supported technology templates

| ID | Focus |
| --- | --- |
| `nextjs` | Routing, server boundaries, and caching |
| `react` | Composition, effects, and UI behavior |
| `fastapi` | Typed APIs and resource lifecycles |
| `typescript` | Strict types and runtime contracts |
| `tailwind` | Responsive, accessible utility CSS |
| `nodejs` | Runtime boundaries and asynchronous I/O |
| `supabase` | RLS, migrations, and tenant isolation |
| `rust` | Ownership, errors, and safe concurrency |
| `go` | Context, goroutines, and dependable HTTP |
| `docker` | Build reproducibility and runtime privileges |

## Command reference

| Command | Behavior | Options |
| --- | --- | --- |
| `list` | List bundled templates | `--json` |
| `search <query>` | Search names, aliases, descriptions, and tags | `--json` |
| `show <template>` | Print one template | `--agent <one>` |
| `add <template...>` | Install bundled rules | `--agent`, `--dry-run`, `--force` |
| `init` | Detect technologies and confirm installation | `--agent`, `--yes`, `--dry-run`, `--force` |
| `status` | List ownership, drift, and bundled updates | `--json` |
| `update` | Apply revisions bundled in the running release | `--agent`, `--dry-run`, `--force` |
| `remove <template...>` | Remove the selected rules | `--agent`, `--dry-run`, `--force` |
| `doctor` | Diagnose metadata, rule drift, and permission issues | `--json` |

Use `--cwd <directory>` for project operations, `--no-color` or `NO_COLOR` for plain output, and `--help` or `--version` for CLI details. Exit codes are 0 for success, 1 for operation failures or doctor findings, and 2 for usage errors.

## Real usage examples

The examples below use the published package command. In a source checkout substitute `node bin/rulekit.js`.

```sh
npx rulekit-cli add nextjs --agent claude
npx rulekit-cli add react --agent cursor
npx rulekit-cli add fastapi --agent codex
npx rulekit-cli add rust --agent windsurf
npx rulekit-cli status --json
npx rulekit-cli update --dry-run
npx rulekit-cli remove rust --agent windsurf
```

## Automatic stack detection

Use `npx rulekit-cli init --agent codex --dry-run` to review the signals behind each candidate. When satisfied, run `npx rulekit-cli init --agent codex` and confirm. In CI, use `--yes` with an explicit agent. Detection uses selected root-level package dependencies and configuration filenames, plus FastAPI dependency declarations and Supabase CLI configuration. Signals can be incomplete in a monorepo. Run from the intended package directory or use `--cwd`.

## Combining multiple templates

```sh
npx rulekit-cli add nextjs typescript tailwind supabase --agent claude,codex
npx rulekit-cli add nextjs --agent all
```

Aliases and repeated IDs resolve to one rule per agent. Every installation includes one shared workflow for each selected agent.

## Safe file management

Existing human text in `CLAUDE.md` and `AGENTS.md` stays outside RuleKit markers. Dedicated files with an unowned name are preserved, including with `--force`. If you edit a managed section, `status` shows the change and updates or removals that would replace it require `--force`. RuleKit backs up affected files under `.rulekit/backups/` before replacement. Keep enduring custom instructions outside markers or in separate agent rules. A dry run writes nothing.

## How RuleKit works

Canonical Markdown and versioned metadata ship with the CLI. Adapters render native project instructions. Commit `.rulekit/manifest.json` alongside generated rules so the team shares ownership and template versions. Ignore `.rulekit/backups/`, `.rulekit/lock`, and temporary files. See [architecture](docs/architecture.md) for recovery details.

## Privacy and security

RuleKit has zero runtime dependencies and makes no network calls. npm may contact the registry for installation. RuleKit neither sends source code to AI services nor runs rule content. See the [security policy](SECURITY.md) for the filesystem trust model and private reporting.

## Contributing

Start with the [contribution guide](CONTRIBUTING.md) or the [template authoring guide](docs/template-authoring.md). Markdown contributions are welcome.

## Roadmap

See the [roadmap](ROADMAP.md) for shipped capabilities and proposals.

## License

[MIT](LICENSE).
