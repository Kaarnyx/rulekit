<img src="assets/logo.svg" alt="RuleKit logo" width="64" height="64">

# RuleKit

**The missing package manager for AI coding rules.**

Install and maintain stack-specific instructions for Claude Code, Cursor, Codex, and Windsurf. RuleKit ships ten templates, runs offline after installation, and preserves existing project instructions.

![License MIT](https://img.shields.io/badge/license-MIT-blue) ![Node.js 22 or newer](https://img.shields.io/badge/Node.js-22%2B-43853d) ![Runtime dependencies zero](https://img.shields.io/badge/runtime_dependencies-0-16725d)

[![CI](https://github.com/Kaarnyx/rulekit/actions/workflows/ci.yml/badge.svg)](https://github.com/Kaarnyx/rulekit/actions/workflows/ci.yml)

![Animated terminal demo showing the RuleKit version, template list, Next.js dry run, installation, and status](assets/demo.gif)

[v0.1.1 terminal transcript](docs/demo-v0.1.1.md) | [v0.1.0 static demo](assets/demo.svg) | [Current release v0.1.2](https://github.com/Kaarnyx/rulekit/releases/tag/v0.1.2)

## Quick start

Install Node.js 22 or newer and Git. Open a terminal in the project where you want to manage rules. Preview the files RuleKit would write, then install and inspect the result:

```sh
npx --yes '--package=github:Kaarnyx/rulekit#v0.1.2' rulekit add nextjs --agent claude --dry-run
npx --yes '--package=github:Kaarnyx/rulekit#v0.1.2' rulekit add nextjs --agent claude
npx --yes '--package=github:Kaarnyx/rulekit#v0.1.2' rulekit status
```

This example manages a section in `CLAUDE.md` and records ownership in `.rulekit/manifest.json`. Use `npx.cmd` if PowerShell blocks the script shim. Replace `status` with `list` to see the templates or with `--version` to check the installed version.

## Installation options

- **GitHub tag.** The quick start pins the current release, v0.1.2.
- **Release TGZ.** If the [v0.1.2 release](https://github.com/Kaarnyx/rulekit/releases/tag/v0.1.2) includes `rulekit-cli-0.1.2.tgz`, download it to your project directory and run `npm install --save-dev ./rulekit-cli-0.1.2.tgz` followed by `npm exec -- rulekit list`.
- **Source ZIP.** Download and extract the source ZIP from the v0.1.2 release, then run `node bin/rulekit.js list` from the extracted directory.

GitHub is the primary distribution channel. **v0.1.2 is the current release.** See the [v0.1.2 release notes](docs/release-v0.1.2.md) for security hardening and strict CI mode, and the [v0.1.1 release notes](docs/release-v0.1.1.md) for the introduction of conflict auditing and backup restoration.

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

See [activation and scope](docs/agent-compatibility.md) and the [live compatibility checklist](docs/compatibility-checklist.md).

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
| `conflicts` | Audit local rules and supported contradictions | `--agent`, `--json`, `--strict`, `--context`, `--config-root` |
| `backups` | List backups and integrity findings (v0.1.1) | `--json` |
| `restore <backup-id>` | Preview or confirm restoration (v0.1.1) | `--yes`, `--dry-run`, `--json`, `--context`, `--config-root` |
| `doctor` | Diagnose metadata, rule drift, and permission issues | `--json` |

Use `--cwd <directory>` for project operations, `--no-color` or `NO_COLOR` for plain output, and `--help` or `--version` for CLI details. Exit codes are 0 for success, 1 for operation failures or doctor findings, and 2 for usage errors.

## Usage examples

The examples use the GitHub package. In a source checkout, use `node bin/rulekit.js` in place of the GitHub command prefix.

```sh
npx --yes '--package=github:Kaarnyx/rulekit#v0.1.2' rulekit add nextjs --agent claude
npx --yes '--package=github:Kaarnyx/rulekit#v0.1.2' rulekit add react --agent cursor
npx --yes '--package=github:Kaarnyx/rulekit#v0.1.2' rulekit add fastapi --agent codex
npx --yes '--package=github:Kaarnyx/rulekit#v0.1.2' rulekit add rust --agent windsurf
npx --yes '--package=github:Kaarnyx/rulekit#v0.1.2' rulekit status --json
npx --yes '--package=github:Kaarnyx/rulekit#v0.1.2' rulekit update --dry-run
npx --yes '--package=github:Kaarnyx/rulekit#v0.1.2' rulekit remove rust --agent windsurf
```

## Automatic stack detection

Use `npx --yes '--package=github:Kaarnyx/rulekit#v0.1.2' rulekit init --agent codex --dry-run` to review the signals behind each candidate. When satisfied, run `npx --yes '--package=github:Kaarnyx/rulekit#v0.1.2' rulekit init --agent codex` and confirm. In CI, use `--yes` with an explicit agent. Detection uses selected root-level package dependencies and configuration filenames, plus FastAPI dependency declarations and Supabase CLI configuration. Signals can be incomplete in a monorepo. Run from the intended package directory or use `--cwd`.

## Combining multiple templates

```sh
npx --yes '--package=github:Kaarnyx/rulekit#v0.1.2' rulekit add nextjs typescript tailwind supabase --agent claude,codex
npx --yes '--package=github:Kaarnyx/rulekit#v0.1.2' rulekit add nextjs --agent all
```

Aliases and repeated IDs resolve to one rule per agent. Every installation includes one shared workflow for each selected agent.

## Safe file management

Existing human text in `CLAUDE.md` and `AGENTS.md` stays outside RuleKit markers. Dedicated files with an unowned name are preserved, including with `--force`. If you edit a managed section, `status` shows the change and updates or removals that would replace it require `--force`. RuleKit backs up affected files under `.rulekit/backups/` before replacement. Keep enduring custom instructions outside markers or in separate agent rules. A dry run writes nothing.

## Conflict discovery and previews

```sh
rulekit conflicts --agent claude
rulekit conflicts --agent cursor,codex --context apps/web --json
rulekit update --force --dry-run --json
```

`conflicts` defaults to all four agents. A preview shows absolute paths, existing project content by ownership, numbered additions and removals, backup destinations, and before/after rule discovery. `--json` also works with the dry-run forms of `add`, `init`, `remove`, and `restore`. The diff displays up to 2,000 changed lines per file. Each preview gets fresh planned backup IDs. The filesystem may update access time on reads. The CLI performs no timestamp writes.

`--context` selects an existing project-relative directory for nested discovery. `--config-root` substitutes an isolated home for personal rule discovery. RuleKit reads only the supported rule paths and does not print entire personal rule files. Project diffs can include sensitive text. Review them locally before sharing.

The matcher recognizes whole English directives like `Use pnpm`, `Package manager: npm`, `Indentation: tabs`, `Use 2 spaces for indentation`, `Formatter: Prettier`, and opposite `Use ESLint` and `Do not use ESLint` directives. Supported package managers are npm, pnpm, Yarn and Bun. Supported formatters are Prettier, Biome and dprint. The explicit use/avoid list also includes TypeScript, JavaScript and Docker. The matcher skips fenced and indented code and HTML comments. It does not interpret arbitrary prose, agent configuration or imported files, and does not automatically resolve conflicts. See [agent compatibility](docs/agent-compatibility.md) for documented precedence and conditional rules.

### Strict CI mode

Conflict checks and dry runs are advisory by default. Add `--strict` to `conflicts` to make it a read-only CI gate. Create a CI-controlled directory such as `.ci-rulekit-home` before running the command. RuleKit uses it for local user configuration discovery.

```sh
npx --yes '--package=github:Kaarnyx/rulekit#v0.1.2' rulekit conflicts --agent all --strict --config-root .ci-rulekit-home --json
```

Example output for an empty project and configuration directory

```json
{
  "sources": [],
  "conflicts": [],
  "notes": [
    "cursor: Account User Rules and Team Rules are unavailable to filesystem discovery."
  ],
  "incomplete": []
}
```

| Exit code | Result |
| --- | --- |
| `0` | The supported scan completed with no unresolved conflicts. |
| `1` | A conflict has unknown or context-dependent precedence, or the analysis was incomplete. |
| `2` | Invalid CLI usage. |

Documented precedence describes loading or precedence guidance and does not guarantee model behavior.

With `--json`, a completed or incomplete audit writes a single JSON report to stdout, including when strict mode returns `1`. The `incomplete` array lists blockers such as invalid managed markers, unreadable sources, ambiguous paths and reached scan limits. The `notes` array includes those diagnostics and informational scope limits, such as the exclusion of Cursor Account User Rules and Team Rules.

## Restore a backup

```sh
rulekit backups --json
rulekit restore <backup-id> --dry-run
rulekit restore <backup-id>
```

Use `--yes` to confirm in automation. Restore verifies new backup payload checksums, checks project ownership, saves the current bytes in a recovery backup and applies the restore with the manifest. A restored managed customization still appears as drift. v0.1.0 backups can be restored when current ownership can be verified. They lack historical manifest snapshots and checksums. Keep backups private and outside version control.

## How RuleKit works

Canonical Markdown and versioned metadata ship with the CLI. Adapters render native project instructions. Commit `.rulekit/manifest.json` alongside generated rules so the team shares ownership and template versions. Ignore `.rulekit/backups/`, `.rulekit/lock`, and temporary files. See [architecture](docs/architecture.md) for recovery details.

## Privacy and security

RuleKit has zero runtime dependencies and makes no network calls. The installation command fetches the package from GitHub. The CLI runs offline after installation. RuleKit neither sends source code to AI services nor runs rule content. See the [security policy](SECURITY.md) for the filesystem trust model and private reporting.

## Contributing

- **Report a bug.** Include the RuleKit version, operating system, agent, and the smallest command that reproduces the problem. [GitHub Issues](https://github.com/Kaarnyx/rulekit/issues)
- **Test an agent.** Record the application version and whether it loaded the generated rules. [Live compatibility checklist](docs/compatibility-checklist.md)
- **Improve a template or the docs.** Make a focused pull request and run `npm run check`. [Contribution guide](CONTRIBUTING.md) and [template authoring guide](docs/template-authoring.md)

## Roadmap

See the [roadmap](ROADMAP.md) for shipped capabilities and proposals.

## License

[MIT](LICENSE).
