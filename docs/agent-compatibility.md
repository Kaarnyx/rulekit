# Agent compatibility

Documentation reviewed on 2026-11-28. Automated tests validate emitted files. Agent application behavior is documented here from vendor sources.

| Agent | Output | Activation and scope | Official documentation |
| --- | --- | --- | --- |
| Claude Code | `CLAUDE.md` | Project Markdown at the selected root. Claude also recognizes `.claude/CLAUDE.md` and local and nested instruction files. RuleKit touches the root destination only. On recent Claude versions, adding a root Claude file can change when Claude loads `AGENTS.md`. Review the project's instruction setting if it depends on both. | [Project memory](https://code.claude.com/docs/en/memory) |
| Cursor | `.cursor/rules/rulekit-*.mdc` | Core uses `alwaysApply: true`. Technology rules use a description and `alwaysApply: false` so the agent can choose them when relevant. Legacy files are left alone. | [Project rules](https://cursor.com/docs/rules) |
| OpenAI Codex | `AGENTS.md` | Selected directory scope. `AGENTS.override.md` takes precedence at that level and nested scopes can contribute more specific instructions. Codex limits combined instruction bytes. Review the project context when installing many templates. | [Custom instructions](https://learn.chatgpt.com/docs/agent-configuration/agents-md) |
| Windsurf | `.windsurf/rules/rulekit-*.md` | Core uses `trigger: always_on`. Technology rules use `trigger: model_decision` with a description. Newer Devin Local documentation confirms loading the legacy Windsurf rules directory. Each emitted rule is bounded to 12,000 characters. | [Workspace rules and migration](https://docs.devin.ai/desktop/devin-local/customizations) |

Paths are relative to the working directory or explicit `--cwd`. RuleKit does not find a Git root or rewrite nested or personal rules. Detection uses existing agent paths as hints and prompts when several choices are plausible. Select an explicit agent in scripts. When moving an existing Claude project from fallback AGENTS.md, check how current instructions are loaded before and after installation.

Use the [real-world compatibility checklist](compatibility-checklist.md) to record live agent behavior by version and platform.

The Cursor rules documentation link may redirect to Grok Build documentation. Confirm the behavior in the Cursor version you use and include that version in any compatibility report.

## Conflict discovery in v0.1.1

Verified against vendor documentation on 2026-12-01. Automated fixtures exercise RuleKit locally. Live agent sessions were not tested.

| Agent | Local sources inspected | Applicability and precedence |
| --- | --- | --- |
| Claude Code | User `~/.claude/CLAUDE.md` and `~/.claude/rules/`, project memory and rules, ancestor directories along `--context`, and candidate `AGENTS.md` files | Claude concatenates memory and loads nested memory on demand. Path-scoped rules and the version/settings-dependent AGENTS.md integration are conditional. The documentation supplies no winning statement for conflicting user and project memory. [Claude memory](https://code.claude.com/docs/en/memory) |
| Cursor | User and project `.cursor/rules/**/*.mdc` and root or context-chain `AGENTS.md` | Cursor documents Team Rules above Project Rules above User Rules. RuleKit applies that precedence to an always-on project MDC versus an always-on user MDC. Glob, manual, intelligent and nested MDC activation is conditional. Precedence across other discovered Cursor sources is reported as unknown when neither rule is conditional. [Cursor rules](https://prod.cursor.com/help/customization/rules) |
| Codex | User `CODEX_HOME` or `~/.codex`, project root and context-chain `AGENTS.override.md` or `AGENTS.md` | The first non-empty recognized candidate at each level is selected, and closer project instructions override earlier guidance in the merged prompt. RuleKit reports that documented ordering. Conflicts within one selected source have unknown precedence. Custom fallback names and instruction byte budgets are outside this audit. [Codex instructions](https://learn.chatgpt.com/docs/agent-configuration/agents-md) |
| Windsurf | `~/.codeium/windsurf/memories/global_rules.md`, workspace `.windsurf/rules/*.md` and root or context-chain `AGENTS.md` | Global rules and root AGENTS.md are always active. Nested AGENTS.md uses an implicit glob and workspace rule activation depends on metadata. Cross-source conflict precedence is unknown. The current English Windsurf URLs redirect to Devin Local, whose defaults can differ. [Windsurf rules](https://docs.windsurf.com/ja/windsurf/cascade/memories) and [Windsurf AGENTS.md](https://docs.windsurf.com/ja/windsurf/cascade/agents-md) |

The audit uses `--cwd` as the repository/workspace root and follows only the selected context chain and supported rule folders. It represents file globs as conditional because a directory alone cannot establish the active file or session. It does not resolve imports, scan ancestors outside the selected root, evaluate enterprise policies or plugin settings, or access Cursor cloud rules. Documented ordering describes instruction handling. Model adherence is unverified.
