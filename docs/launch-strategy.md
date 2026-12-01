# Launch strategy

## Positioning and setup

Repository description: Install and maintain versioned AI coding rules for Claude Code, Cursor, Codex, and Windsurf with a local CLI.

Use topics such as `ai-coding-agents`, `claude-code`, `cursor`, `openai-codex`, `windsurf`, `agents-md`, `developer-tools`, `nodejs`, and `cli`. Keep the actual terminal demo next to the source quick start. Announce after the GitHub Release is live, both assets download successfully, and the pinned quick start works. npm registry publishing is postponed.

Ask early users which template they tried, which local conventions they kept, and where agent activation was unclear. Use issue forms and a feedback discussion if enabled. Reply to reports with reproducible follow-up questions. Acknowledge contributors by name or handle with their permission in release notes. Review issues regularly, maintain dependencies and docs, and write clear release notes for behavior and template changes.

## Seven-day launch plan

| Day | Work |
| --- | --- |
| 1 | Verify the pinned install, release downloads, and README demo. Publish the DEV walkthrough after approval, with one clear request for feedback. |
| 2 | Submit Show HN if RuleKit has not already had a Show HN. Stay available to explain why you built it and answer practical questions. |
| 3 | Share the short X post. Reply to substantive feedback and record reproducible issues in GitHub Issues. |
| 4 | Share in one relevant subreddit if its rules permit maintainer posts. Use the subreddit-specific format and disclose your role. |
| 5 | Ask for compatibility feedback in one relevant Discord channel that accepts project showcases. Keep the request specific and respond in the same thread. |
| 6 | Run the [agent compatibility checklist](compatibility-checklist.md) where you have access. Publish only observed results. Turn reproducible issues into focused tasks. |
| 7 | Summarize recurring feedback, thank contributors who agree to be credited, and prioritize fixes and documentation. Keep one place for ongoing support. |

Use the [platform-specific drafts](launch-posts.md) after owner approval. Check each venue at posting time. For Hacker News, follow the [Show HN guidelines](https://news.ycombinator.com/showhn.html). On Reddit and Discord, check the subreddit or server rules and use its designated showcase channel when one exists. Skip venues that prohibit the post. Avoid repeated cross-posts, unsolicited messages, vote requests, purchased stars, and coordinated engagement.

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
