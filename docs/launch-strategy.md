# Launch strategy

## Positioning and setup

Repository description: Install and maintain versioned AI coding rules for Claude Code, Cursor, Codex, and Windsurf with a local CLI.

Use topics such as `ai-coding-agents`, `claude-code`, `cursor`, `openai-codex`, `windsurf`, `agents-md`, `developer-tools`, `nodejs`, and `cli`. Keep the actual terminal demo next to the source quick start. Announce after the GitHub Release is live, both assets download successfully, and the pinned quick start works. npm registry publishing is postponed.

Ask early users which template they tried, which local conventions they kept, and where agent activation was unclear. Use issue forms and a feedback discussion if enabled. Reply to reports with reproducible follow-up questions. Acknowledge contributors by name or handle with their permission in release notes. Review issues regularly, maintain dependencies and docs, and write clear release notes for behavior and template changes.

## Announcement drafts

**Show HN or a forum**

> Show HN: RuleKit — versioned project instructions for four AI coding agents
>
> I built a local CLI for installing and maintaining stack-specific instructions across Claude Code, Cursor, Codex, and Windsurf. It ships ten templates and gives you a dry run before touching project files. Try `npx --yes --package=github:Kaarnyx/rulekit#v0.1.0 rulekit add nextjs --agent claude --dry-run`. I’d like feedback from teams that already maintain their own instructions. What would you need to trust an update?

**Dev.to or LinkedIn**

> AI coding instructions drift when the same project supports several assistants. RuleKit installs from one versioned template library and records what it generated. The first release includes Next.js, React, TypeScript, FastAPI, and six more stacks. The repo includes a real installation example and contribution instructions for adding Markdown templates. Try a dry run on a small project and tell me which detection signal or rule needs work.

**X or short community post**

> RuleKit installs project rules for Claude Code, Cursor, Codex, and Windsurf. Try `npx --yes --package=github:Kaarnyx/rulekit#v0.1.0 rulekit list`. I’d welcome feedback on how the rules fit your project.

Attach the verified GitHub Release link and mention your role. Share on Show HN, relevant Reddit or Discord developer communities, Dev.to, Product Hunt, X, and LinkedIn when their rules permit. Tailor posts to each community, answer questions directly, and avoid repeated cross-posts or unsolicited messages.

## First contribution issues

1. Add a SQLite template backed by official documentation and sample migration checks.
2. Propose a Vue template with version-specific examples.
3. Add a fixture for FastAPI with an explicitly named requirements file and document detection scope.
4. Improve the Windows troubleshooting table with a verified npm shim example.
5. Add an example of preserving existing Claude instructions that import AGENTS.md.
6. Check Cursor rule discovery in a real workspace and document the tested version.
7. Verify Windsurf compatibility across legacy and migrated workspace configurations.
8. Review README keyboard accessibility and SVG text alternatives.
9. Document project-directory selection with verified monorepo examples.
10. Add a fixture for a mixed line-ending project and show which bytes survive update and removal.

Open each issue with expected behavior, reproduction or a primary reference, and one verification step. Invite focused template reviews after contributors have tried the corresponding stacks.
