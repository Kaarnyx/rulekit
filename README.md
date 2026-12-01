<img src="assets/logo.svg" alt="RuleKit logo" width="64" height="64">

# RuleKit

**The missing package manager for AI coding rules.**

Install and maintain stack-specific instructions for Claude Code, Cursor, Codex, and Windsurf. RuleKit ships ten templates, runs offline after installation, and preserves existing project instructions.

![License MIT](https://img.shields.io/badge/license-MIT-blue) ![Node.js 22 or newer](https://img.shields.io/badge/Node.js-22%2B-43853d) ![Runtime dependencies zero](https://img.shields.io/badge/runtime_dependencies-0-16725d)

[![CI](https://github.com/Kaarnyx/rulekit/actions/workflows/ci.yml/badge.svg)](https://github.com/Kaarnyx/rulekit/actions/workflows/ci.yml)

## Quick start

Install Node.js 22 or newer and Git. From the project where you want coding rules:

```sh
npx --yes --package=github:Kaarnyx/rulekit rulekit --version
npx --yes --package=github:Kaarnyx/rulekit rulekit list
npx --yes --package=github:Kaarnyx/rulekit rulekit add nextjs --agent claude --dry-run
npx --yes --package=github:Kaarnyx/rulekit rulekit add nextjs --agent claude
```

The last command installs Next.js guidance in `CLAUDE.md` and tracks the managed rules in `.rulekit/manifest.json`. Use `npx.cmd` instead of `npx` if Windows PowerShell blocks the script shim. [Terminal demonstration](assets/demo.svg)

## Installation and releases

GitHub is the primary distribution channel. The quick-start commands follow the default branch. Once the **v0.1.0** tag is published, pin that version for reproducible installs:

```sh
npx --yes --package=github:Kaarnyx/rulekit#v0.1.0 rulekit --version
npx --yes --package=github:Kaarnyx/rulekit#v0.1.0 rulekit add nextjs --agent claude
```

Once the release is published, download the TGZ or ZIP from [GitHub Releases](https://github.com/Kaarnyx/rulekit/releases). Install the downloaded TGZ into your project with `npm install --save-dev ./rulekit-cli-0.1.0.tgz` and run `npm exec -- rulekit list`. To use the ZIP, extract it and run `node bin/rulekit.js list` from the extracted directory. The npm registry publication is postponed.

## Features

- Install ten technology templates across four coding agents from one catalog.
- Detect supported technologies from project files and preview changes before writing.
- Keep existing instructions, detect edits to managed rules, and preview updates or removal.
- Update from the templates bundled with the version you run. RuleKit has zero runtime dependencies and needs no account or API key at runtime.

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

The examples use the GitHub package. In a source checkout, use `node bin/rulekit.js` in place of the GitHub command prefix.

```sh
npx --yes --package=github:Kaarnyx/rulekit rulekit add nextjs --agent claude
npx --yes --package=github:Kaarnyx/rulekit rulekit add react --agent cursor
npx --yes --package=github:Kaarnyx/rulekit rulekit add fastapi --agent codex
npx --yes --package=github:Kaarnyx/rulekit rulekit add rust --agent windsurf
npx --yes --package=github:Kaarnyx/rulekit rulekit status --json
npx --yes --package=github:Kaarnyx/rulekit rulekit update --dry-run
npx --yes --package=github:Kaarnyx/rulekit rulekit remove rust --agent windsurf
```

## Automatic stack detection

Use `npx --yes --package=github:Kaarnyx/rulekit rulekit init --agent codex --dry-run` to review the signals behind each candidate. When satisfied, run `npx --yes --package=github:Kaarnyx/rulekit rulekit init --agent codex` and confirm. In CI, use `--yes` with an explicit agent. Detection uses selected root-level package dependencies and configuration filenames, plus FastAPI dependency declarations and Supabase CLI configuration. Signals can be incomplete in a monorepo. Run from the intended package directory or use `--cwd`.

## Combining multiple templates

```sh
npx --yes --package=github:Kaarnyx/rulekit rulekit add nextjs typescript tailwind supabase --agent claude,codex
npx --yes --package=github:Kaarnyx/rulekit rulekit add nextjs --agent all
```

Aliases and repeated IDs resolve to one rule per agent. Every installation includes one shared workflow for each selected agent.

## Safe file management

Existing human text in `CLAUDE.md` and `AGENTS.md` stays outside RuleKit markers. Dedicated files with an unowned name are preserved, including with `--force`. If you edit a managed section, `status` shows the change and updates or removals that would replace it require `--force`. RuleKit backs up affected files under `.rulekit/backups/` before replacement. Keep enduring custom instructions outside markers or in separate agent rules. A dry run writes nothing.

## How RuleKit works

Canonical Markdown and versioned metadata ship with the CLI. Adapters render native project instructions. Commit `.rulekit/manifest.json` alongside generated rules so the team shares ownership and template versions. Ignore `.rulekit/backups/`, `.rulekit/lock`, and temporary files. See [architecture](docs/architecture.md) for recovery details.

## Privacy and security

RuleKit has zero runtime dependencies and makes no network calls. The installation command fetches the package from GitHub. The CLI runs offline after installation. RuleKit neither sends source code to AI services nor runs rule content. See the [security policy](SECURITY.md) for the filesystem trust model and private reporting.

## Contributing

Start with the [contribution guide](CONTRIBUTING.md) or the [template authoring guide](docs/template-authoring.md). For a general bug, use [GitHub Issues](https://github.com/Kaarnyx/rulekit/issues) and include the version and reproduction steps. For documentation or template changes, make a focused pull request and run `npm run check` before submitting.

## Roadmap

See the [roadmap](ROADMAP.md) for shipped capabilities and proposals.

## License

[MIT](LICENSE).
