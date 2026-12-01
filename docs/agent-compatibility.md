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
