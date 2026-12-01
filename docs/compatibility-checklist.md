# Real-world agent compatibility checklist

This is a test plan. Automated RuleKit tests cover generated files and local behavior. Record live agent checks only after running them.

## Set up a disposable project

- Record the agent name, exact version, operating system, Node.js version, RuleKit version, date, and relevant agent settings.
- Use an isolated project with synthetic code and no credentials. Capture the file list and checksums before changing anything. Keep the application's own rules and global setup in the test notes.
- Run the pinned GitHub command with `add nextjs --agent <id> --dry-run` and verify the project remains unchanged. Run again without `--dry-run`. Record the actual installed paths and `rulekit status` output.
- Open a fresh agent session in the project. Where available, inspect the agent's context or rule UI. Ask for a harmless plan relevant to one template rule. Record the context evidence and the observed response separately. A plausible response alone does not establish that the rules loaded.

## Agent-specific checks

| Agent | Expected files | Checks to run |
| --- | --- | --- |
| Claude Code | `CLAUDE.md` | Prepopulate the file with a harmless team instruction. Verify it survives install and removal. Use `/context all` where supported and confirm the project file appears. If the project also uses `AGENTS.md`, record how the selected instruction-loading settings affect it. |
| Cursor | `.cursor/rules/rulekit-*.mdc` | Check in the Rules UI that the core rule is always applied. Test a Next.js task to check whether the technology rule is selected through its description. Repeat with an unrelated task and record any difference. |
| Codex | `AGENTS.md` | Start sessions at the root and in a nested directory and compare effective instructions. In a separate disposable fixture, add `AGENTS.override.md` at the same level and document its effect. |
| Windsurf | `.windsurf/rules/rulekit-*.md` | Confirm that the installed app version discovers the directory. Test the always-on core and the model-selected Next.js rule with relevant and unrelated tasks. If testing a newer Devin workspace, record the migration settings and which directory the app actually loaded. |

## Maintenance and results

- Repeat installation and verify no duplicate rules. Check that removal preserves the original notes and unrelated rule files.
- In the disposable project, add a harmless edit to a managed rule and confirm `status` reports drift. Preview an update and capture how RuleKit reports the conflict. Avoid forcing an update unless checking backup behavior in that fixture.
- Mark each check as **Pass**, **Fail**, **Blocked**, or **Not run**, with a short observation and non-sensitive evidence. Share sanitized results through GitHub Issues, using the [agent format reference](agent-compatibility.md) for expected paths and activation.
